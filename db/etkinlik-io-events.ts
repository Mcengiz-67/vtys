import { z } from 'zod'
import { missingDescription, plainText, statedFee } from './event-source-fields.ts'
import type { ImportedEvent } from './sync-live-events.ts'

const endpoint = 'https://etkinlik.io/api/v2/events'
const text = z.string().nullish()
const publisherDate = z.iso.datetime({ offset: true })
const venue = z.object({
  name: text, city: z.object({ name: text }).nullish(), city_name: text,
  district: z.object({ name: text }).nullish(), district_name: text, address: text, lat: text, lng: text,
})
const pageSchema = z.object({
  meta: z.object({ total_count: z.number().int().nonnegative() }),
  items: z.array(z.object({
    id: z.number().int().positive(), name: z.string().trim().min(1), url: z.string(), content: text,
    start_r001: publisherDate, end_r001: publisherDate.nullish(), is_free: z.boolean(), poster_url: text,
    category: z.object({ name: text }).nullish(), format: z.object({ name: text }).nullish(),
    venue_type: z.enum(['VENUE', 'MANUAL', 'ONLINE']), venue_data: venue.nullish(),
  })),
})
type PublisherEvent = z.infer<typeof pageSchema>['items'][number]

function cityKey(name: string) {
  return name.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i')
}

function httpsUrl(value: string | null | undefined) {
  const url = URL.parse(value ?? '')
  return url?.protocol === 'https:' && !url.username && !url.password ? url : null
}

function coordinate(value: string | null | undefined, limit: number) {
  if (!value?.trim()) return null
  const number = Number(value)
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null
}

function toCatalogEvent(item: PublisherEvent, now: string): ImportedEvent | null {
  const starts = new Date(item.start_r001).toISOString()
  const end = item.end_r001 ? new Date(item.end_r001).toISOString() : null
  const ends = end && end > starts ? end : null
  if ((ends ?? starts) <= now) return null

  const source = httpsUrl(item.url)
  if (!source || !['etkinlik.io', 'www.etkinlik.io'].includes(source.hostname)) {
    throw new Error(`Etkinlik.io etkinlik bağlantısı geçersiz (${item.id}).`)
  }
  const description = plainText(item.content).replaceAll('\u0000', '') || missingDescription
  const statedPrice = statedFee(description)
  const place = item.venue_data
  const latitude = coordinate(place?.lat, 90)
  const longitude = coordinate(place?.lng, 180)
  const hasPoint = latitude !== null && longitude !== null && (latitude !== 0 || longitude !== 0)
  return {
    external_id: String(item.id), title: [...item.name.replaceAll('\u0000', '')].slice(0, 180).join('').trim(),
    description, starts_at: starts, ends_at: ends, time_precision: ends ? 'exact' : 'start',
    fee: item.is_free ? 0 : (statedPrice ?? 0) > 0 ? statedPrice : null,
    min_age: null, application_required: 'unknown', image_url: httpsUrl(item.poster_url)?.href ?? null,
    source_url: source.href, source_category: item.category?.name?.trim() || item.format?.name?.trim() || null,
    admission: item.is_free ? 'Ücretsiz' : 'Ücretli', venue_name: place?.name?.trim() || null,
    venue_address: place?.address?.trim() || null,
    district_name: place?.district?.name?.trim() || place?.district_name?.trim() || null,
    latitude: hasPoint ? latitude : null, longitude: hasPoint ? longitude : null,
  }
}

export async function loadEtkinlikIo(cities: { code: string; name: string }[], token: string,
  request: typeof fetch = fetch) {
  if (!token.trim()) throw new Error('Etkinlik.io yayıncı API anahtarı gerekli (ETKINLIK_IO_TOKEN).')
  const cityCodes = new Map(cities.map(city => [cityKey(city.name), city.code]))
  const afyonCode = cityCodes.get('afyonkarahisar')
  if (afyonCode) cityCodes.set('afyon', afyonCode)

  const byCity = new Map<string, ImportedEvent[]>()
  const seen = new Set<number>()
  const now = new Date().toISOString()
  let offset = 0
  let total: number | undefined
  let unmatchedLocations = 0
  do {
    const url = new URL(endpoint)
    url.search = new URLSearchParams({ skip: String(offset), take: '50', sort_by: 'upcoming' }).toString()
    const response = await request(url, {
      headers: { 'X-Etkinlik-Token': token, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`Etkinlik.io API HTTP ${response.status}.`)
    const page = pageSchema.safeParse(await response.json())
    if (!page.success) throw new Error('Etkinlik.io API yanıtı beklenen V2 sözleşmesine uymuyor.')
    const { items, meta: { total_count: count } } = page.data
    if ((total !== undefined && total !== count) || offset + items.length > count || (!items.length && offset < count)) {
      throw new Error('Etkinlik.io kataloğu sayfalama sırasında değişti. Aktarımı tekrar çalıştırın.')
    }
    total = count
    offset += items.length
    for (const item of items) {
      if (seen.has(item.id)) throw new Error('Etkinlik.io sayfalarında aynı etkinlik tekrarlandı. Aktarımı tekrar çalıştırın.')
      seen.add(item.id)
      if (item.venue_type === 'ONLINE') continue
      const place = item.venue_data
      const city = cityCodes.get(cityKey(place?.city?.name || place?.city_name || ''))
      if (!city) {
        unmatchedLocations++
        continue
      }
      const record = toCatalogEvent(item, now)
      if (!record) continue
      const records = byCity.get(city) ?? []
      records.push(record)
      byCity.set(city, records)
    }
  } while (offset < total)

  return { byCity, listings: offset, unmatchedLocations }
}
