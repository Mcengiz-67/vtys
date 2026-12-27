import { z } from 'zod'
import type { PoolClient } from 'pg'
import { database, transaction } from '../packages/data-access/src/db.ts'
import { missingDescription, plainText, statedFee } from './event-source-fields.ts'
import { loadEtkinlikIo } from './etkinlik-io-events.ts'
import { publicCalendarFeeds, reviewedCalendarFeeds } from './public-event-calendars.ts'
import { reviewedBubiletPrograms } from './bubilet-programs.ts'
import { reviewedPrograms } from './reviewed-event-programs.ts'
import { mebCourseFeeds } from './meb-course-calendar.ts'

const base = 'https://acikveriwapi.izmir.bel.tr/KulturSanat/'
const bursaEndpoint = 'https://bapi.bursa.bel.tr/apigateway/acikveri/etkinlik'
const textField = z.string().nullish()
const reference = z.object({ id: z.guid(), ad: textField })
const eventFields = z.object({ id: z.guid(), ad: z.string().trim().min(1).max(180), kisaAciklama: textField,
  aciklama: textField, gorselUrl: textField, yasSiniri: z.number().int().min(0).max(120).nullish() })
const listing = eventFields.extend({ kategoriler: z.array(reference).nullish() })
const session = z.object({ id: z.guid(), baslangic: z.string(), bitis: textField, seansTipiAdi: textField,
  mekan: reference.nullish() })
const detail = eventFields.extend({ seanslar: z.array(session) })
const venue = reference.extend({ adres: textField, enlem: z.coerce.number().min(-90).max(90).nullish(),
  boylam: z.coerce.number().min(-180).max(180).nullish() })
const bursaItem = z.object({ id: z.number().int().positive(), adi: z.string().trim().min(1).max(180), icerik: textField,
  tarih_baslama: z.string(), tarih_bitis: textField, link: textField, foto_url: textField, kategori: textField,
  mekan: textField, diger_mekan: textField, latitude: z.number().min(-90).max(90).nullish(), longitude: z.number().min(-180).max(180).nullish() })
export type ImportedEvent = { external_id: string; title: string; description: string; starts_at: string; ends_at: string | null;
  fee: number | null; min_age: number | null; application_required: string; image_url: string | null; source_url: string;
  requirements_status?: 'complete' | 'unknown';
  source_category: string | null; admission: string | null; venue_name: string | null; venue_address: string | null;
  latitude: number | null; longitude: number | null; district_name?: string | null; time_precision?: 'exact' | 'start' | 'date' }
type EventSource = { source: string; sourceName: string; cityCode: string; city: string; institutionName: string;
  institutionUrl: string; license: string | null; completeSnapshot?: boolean; categoryName?: string }
export type EventFeed = EventSource & {
  load: () => Promise<{ listings: number; events: ImportedEvent[] }> }

async function fetchSource<T>(url: string, schema: z.ZodType<T>) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' })
  if (!response.ok) throw new Error(`Açık veri kaynağı HTTP ${response.status}: ${url}`)
  return schema.parse(await response.json())
}

function localInstant(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null
  const date = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + '+03:00')
  return Number.isFinite(date) ? new Date(date).toISOString() : null
}

function officialUrl(value: string | null | undefined, domains: string[]) {
  const url = value ? URL.parse(value) : null
  return url?.protocol === 'https:' && !url.username && !url.password &&
    domains.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain))
    ? url.href : null
}

const now = new Date().toISOString()
async function loadIzmir() {
  const [listings, venues] = await Promise.all([
    fetchSource(base + 'EtkinlikleriGetir', z.array(listing)), fetchSource(base + 'MekanlariGetir', z.array(venue)),
  ])
  const places = new Map(venues.map(place => [place.id, place]))
  const events: ImportedEvent[] = []
  for (let offset = 0; offset < listings.length; offset += 4) {
    const batch = await Promise.all(listings.slice(offset, offset + 4).map(async item => {
      const url = base + 'EtkinlikDetayiniGetir?etkinlikId=' + item.id
      const event = await fetchSource(url, detail)
      if (event.id !== item.id) throw new Error('Etkinlik detay kimliği liste ile eşleşmedi.')
      const description = plainText(event.aciklama) || plainText(event.kisaAciklama) || missingDescription
      return event.seanslar.flatMap(show => {
        const starts = localInstant(show.baslangic)
        const end = localInstant(show.bitis)
        const ends = starts && end && end > starts ? end : null
        if (!starts || (ends ?? starts) <= now) return []
        const place = show.mekan && places.get(show.mekan.id)
        const admission = show.seansTipiAdi?.trim() || null
        const admissionKey = admission?.toLocaleLowerCase('tr') ?? ''
        const coordinates = place && place.enlem != null && place.boylam != null && (place.enlem !== 0 || place.boylam !== 0)
        return [{ external_id: `${event.id}:${show.id}`, title: event.ad, description, starts_at: starts, ends_at: ends,
          fee: admissionKey.startsWith('ücretsiz') ? 0 : statedFee(description), min_age: event.yasSiniri || null,
          application_required: admissionKey.includes('biletsiz') ? 'no' : 'unknown',
          requirements_status: admissionKey === 'ücretsiz, biletsiz giriş' &&
            !/(rezervasyon|ön kayıt|ön başvuru|davetiye|katılım şart)/iu.test(description.toLocaleLowerCase('tr'))
            ? 'complete' as const : undefined,
          image_url: officialUrl(event.gorselUrl ?? item.gorselUrl, ['izmir.bel.tr']), source_url: url,
          source_category: item.kategoriler?.[0]?.ad ?? null, admission, venue_name: place?.ad ?? show.mekan?.ad ?? null,
          venue_address: place?.adres ?? null, latitude: coordinates ? place.enlem ?? null : null,
          longitude: coordinates ? place.boylam ?? null : null }]
      })
    }))
    events.push(...batch.flat())
  }
  return { listings: listings.length, events }
}

async function loadBursa() {
  const rowList = z.array(bursaItem)
  const payload = await fetchSource(bursaEndpoint, z.union([rowList, z.object({ data: rowList }), z.object({ result: rowList })]))
  const listings = Array.isArray(payload) ? payload : 'data' in payload ? payload.data : payload.result
  const events: ImportedEvent[] = listings.flatMap(item => {
    const starts = localInstant(item.tarih_baslama.replace(' ', 'T'))
    const end = localInstant(item.tarih_bitis?.replace(' ', 'T'))
    const ends = starts && end && end > starts ? end : null
    if (!starts || (ends ?? starts) <= now) return []
    const hasPoint = item.latitude != null && item.longitude != null && (item.latitude !== 0 || item.longitude !== 0)
    const description = plainText(item.icerik) || missingDescription
    return [{ external_id: String(item.id), title: item.adi, description,
      starts_at: starts, ends_at: ends, fee: statedFee(description), min_age: null, application_required: 'unknown',
      image_url: officialUrl(item.foto_url, ['bursa.bel.tr']),
      source_url: officialUrl(item.link, ['bursa.bel.tr', 'bursamuze.com']) ?? 'https://acikyesil.bursa.bel.tr/dataset/etkinlikler',
      source_category: item.kategori?.trim() || null, admission: null, venue_name: item.mekan || item.diger_mekan || null,
      venue_address: null, latitude: hasPoint ? item.latitude ?? null : null, longitude: hasPoint ? item.longitude ?? null : null }]
  })
  return { listings: listings.length, events }
}

const feeds: EventFeed[] = [
  { source: 'izmir-open-data', sourceName: 'İzmir Büyükşehir Belediyesi Açık Veri', cityCode: '35', city: 'İzmir',
    institutionName: 'İzmir Büyükşehir Belediyesi', institutionUrl: 'https://www.izmir.bel.tr',
    license: 'https://acikveri.bizizmir.com/tr/license', load: loadIzmir },
  { source: 'bursa-open-data', sourceName: 'Bursa Açık Yeşil Platformu', cityCode: '16', city: 'Bursa',
    institutionName: 'Bursa Büyükşehir Belediyesi', institutionUrl: 'https://www.bursa.bel.tr',
    license: 'https://acikyesil.bursa.bel.tr/license', load: loadBursa },
]

async function persist(client: PoolClient, feed: EventSource, records: ImportedEvent[], identity = feed.source) {
  const { source, sourceName, cityCode, institutionName, institutionUrl, license } = feed
  if (records.length) {
    const { rows: [refs] } = await client.query(`select (select id from cities where code=$1) city,
      (select id from categories where name=$2) category`, [cityCode, feed.categoryName ?? 'Kültür ve sanat'])
    if (!refs.city || !refs.category) throw new Error('Önce veritabanı migration komutunu çalıştırın.')
    const { rows: [institution] } = await client.query(`insert into institutions(id,name,city_id,official_url,verification_status)
      values(md5($1)::uuid,$2,$3,$4,'verified')
      on conflict(id) do update set name=excluded.name returning id`, [source, institutionName, refs.city, institutionUrl])
    const json = JSON.stringify(records)
    await client.query(`insert into events(id,institution_id,category_id,city_id,district_id,title,description,starts_at,ends_at,fee,
      min_age,application_required,requirements_status,status,published_at,source)
      select md5($6||':'||r.external_id)::uuid,$2,$3,$4,fn_catalog_district($4,r.district_name,r.venue_name,r.venue_address),
        r.title,r.description,r.starts_at,r.ends_at,r.fee,r.min_age,
        r.application_required,coalesce(r.requirements_status,'unknown'),'published',now(),$1 from jsonb_to_recordset($5) as r(external_id text,title text,
        description text,starts_at timestamptz,ends_at timestamptz,fee numeric,min_age smallint,application_required text,
        district_name text,venue_name text,venue_address text,requirements_status text)
      on conflict(id) do update set title=excluded.title,description=excluded.description,starts_at=excluded.starts_at,
        ends_at=excluded.ends_at,fee=excluded.fee,min_age=excluded.min_age,application_required=excluded.application_required,
        requirements_status=case when excluded.requirements_status='complete' or excluded.source='izmir-open-data'
          then excluded.requirements_status else events.requirements_status end,
        institution_id=excluded.institution_id,category_id=excluded.category_id,city_id=excluded.city_id,source=excluded.source,
        district_id=case when events.city_id<>excluded.city_id then excluded.district_id
                         when events.venue_id is null then coalesce(excluded.district_id,events.district_id)
                         else events.district_id end,
        venue_id=case when events.city_id=excluded.city_id then events.venue_id end,
        status='published',updated_at=now()
      where (events.title,events.description,events.starts_at,events.ends_at,events.fee,events.min_age,
        events.application_required,events.status,events.institution_id,events.category_id,events.city_id,events.source) is distinct from
        (excluded.title,excluded.description,excluded.starts_at,excluded.ends_at,excluded.fee,excluded.min_age,
        excluded.application_required,excluded.status,excluded.institution_id,excluded.category_id,excluded.city_id,excluded.source)
        or (excluded.requirements_status='complete' or excluded.source='izmir-open-data')
           and events.requirements_status is distinct from excluded.requirements_status
        or (events.venue_id is null and excluded.district_id is not null
            and events.district_id is distinct from excluded.district_id)`,
    [source, institution.id, refs.category, refs.city, json, identity])
    await client.query(`insert into event_source_details(event_id,external_id,source_name,source_url,license_url,image_url,
      source_category,admission,venue_name,venue_address,latitude,longitude,time_precision)
      select md5($1||':'||r.external_id)::uuid,r.external_id,$2,r.source_url,$3,r.image_url,r.source_category,
        r.admission,r.venue_name,r.venue_address,r.latitude,r.longitude,coalesce(r.time_precision,'exact')
      from jsonb_to_recordset($4) as r(external_id text,source_url text,image_url text,source_category text,admission text,
        venue_name text,venue_address text,latitude float8,longitude float8,time_precision text)
      on conflict(event_id) do update set source_url=excluded.source_url,image_url=excluded.image_url,
        source_category=excluded.source_category,admission=excluded.admission,venue_name=excluded.venue_name,
        venue_address=excluded.venue_address,latitude=excluded.latitude,longitude=excluded.longitude,
        time_precision=excluded.time_precision,synced_at=now()`,
    [identity, sourceName, license, json])
  }
  if (feed.completeSnapshot !== false) await client.query(`update events set status='archived',updated_at=now() where source=$1 and status='published'
    and (ends_at is null or ends_at>now()) and not exists (
      select 1 from unnest($2::text[]) as item(external_id) where id=md5($3||':'||item.external_id)::uuid
    )`, [source, records.map(event => event.external_id), identity])
}

function report(source: string, listings: number, records: ImportedEvent[], extra: object) {
  console.log(JSON.stringify({ source, listings, sessions: records.length,
    photos: records.filter(event => event.image_url).length, knownPrices: records.filter(event => event.fee !== null).length,
    ...extra }))
}

function reportFailure(source: string, error: unknown) {
  console.error(source, error instanceof Error ? error.message : 'Aktarım başarısız.')
  process.exitCode = 1
}

async function main() {
  const onlyPublisher = process.argv.includes('--etkinlik-io')
  const onlyBubilet = process.argv.includes('--bubilet')
  const onlyReviewed = process.argv.includes('--reviewed')
  const onlyMeb = process.argv.includes('--meb')
  const onlyGsb = process.argv.includes('--gsb')
  const cityCode = process.argv.find(arg => arg.startsWith('--city='))?.slice('--city='.length)
  if ([onlyPublisher, onlyBubilet, onlyReviewed, onlyMeb, onlyGsb].filter(Boolean).length > 1) {
    throw new Error('Bir seferde bir aktarım kaynağı seçin.')
  }
  const token = process.env.ETKINLIK_IO_TOKEN?.trim()
  if (onlyPublisher && !token) throw new Error('Etkinlik.io yayıncı API anahtarı gerekli (ETKINLIK_IO_TOKEN).')

  const db = database('DATABASE_MIGRATION_URL')
  try {
    const syncFeed = async (feed: EventFeed) => {
      try {
        const { listings, events } = await feed.load()
        const unique = [...new Map(events.map(event => [event.external_id, event])).values()]
        await transaction(db, null, async client => {
          await client.query('select pg_advisory_xact_lock(hashtext($1))', ['sana:catalog:' + feed.source])
          await persist(client, feed, unique)
        })
        report(feed.sourceName, listings, unique, { city: feed.city })
      } catch (error) { reportFailure(feed.sourceName, error) }
    }
    if (onlyBubilet || onlyReviewed) {
      const programs = onlyBubilet ? reviewedBubiletPrograms : reviewedPrograms
      for (const feed of reviewedCalendarFeeds(programs)) await syncFeed(feed)
      return
    }
    const { rows: cities } = await db.query<{code:string;name:string}>('select code,name from cities order by code')
    if (onlyMeb || onlyGsb) {
      const sources = onlyMeb ? mebCourseFeeds(cities) : await (await import('./gsb-sports-calendar.ts')).gsbSportsFeeds(cities)
      const queue = cityCode ? sources.filter(feed => feed.cityCode === cityCode) : sources
      if (!queue.length) throw new Error('Eşitleme için geçerli bir il kodu gerekli.')
      await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
        for (let feed = queue.shift(); feed; feed = queue.shift()) await syncFeed(feed)
      }))
      return
    }
    const publicSync = onlyPublisher ? Promise.resolve() : publicCalendarFeeds(cities, syncFeed, feeds)

    const publisher = 'Etkinlik.io'
    const publisherSync = token ? transaction(db, null, async client => {
      const identity = 'etkinlik-io'
      await client.query('select pg_advisory_xact_lock(hashtext($1))', ['sana:catalog:' + identity])
      if (!cities.length) throw new Error('Önce veritabanı migration komutunu çalıştırın.')
      const catalog = await loadEtkinlikIo(cities, token)
      for (const city of cities) {
        const records = catalog.byCity.get(city.code)
        if (records) await persist(client, { source: `${identity}-${city.code}`, sourceName: publisher,
          cityCode: city.code, city: city.name, institutionName: publisher, institutionUrl: 'https://etkinlik.io/',
          license: null, completeSnapshot: false }, records, identity)
      }
      const records = [...catalog.byCity.values()].flat()
      await client.query(`update events set status='archived',updated_at=now()
        where source like 'etkinlik-io-%' and status='published' and not exists (
          select 1 from unnest($1::text[]) as item(external_id) where id=md5($2||':'||item.external_id)::uuid
        )`, [records.map(event => event.external_id), identity])
      return { catalog, records }
    }).then(({ catalog, records }) => report(publisher, catalog.listings, records, {
      provinces: catalog.byCity.size, unmatchedLocations: catalog.unmatchedLocations,
    })).catch(error => reportFailure(publisher, error)) : Promise.resolve()

    const results = await Promise.allSettled([publicSync, publisherSync])
    for (const result of results) if (result.status === 'rejected') throw result.reason
  } finally {
    await db.end()
  }
}

await main().catch(error => reportFailure('Etkinlik aktarımı', error))
