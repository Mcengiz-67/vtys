import { createHash } from 'node:crypto'
import { defaultTreeAdapter as dom, parse } from 'parse5'
import type { DefaultTreeAdapterTypes as Tree } from 'parse5'
import { z } from 'zod'
import type { EventFeed, ImportedEvent } from './sync-live-events.ts'
import { reviewedPrograms } from './reviewed-event-programs.ts'
import type { Program } from './reviewed-event-programs.ts'

type City = { code: string; name: string }
type CalendarEntry = { id: string; title: string; category: string; url: string; day: string; lastDay?: string;
  time?: string; endTime?: string; venue?: string; district?: string; fee?: number; admission?: string; minAge?: number; imageUrl?: string;
  openAdmission?: boolean; latitude?: number; longitude?: number }
type Calendar = Omit<EventFeed, 'load' | 'license'> & { entries: () => Promise<CalendarEntry[]> }
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
const months = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık']

function nodes(root: Tree.ParentNode, predicate: (element: Tree.Element) => boolean): Tree.Element[] {
  const matches: Tree.Element[] = []
  for (const node of root.childNodes) if (dom.isElementNode(node)) {
    if (predicate(node)) matches.push(node)
    matches.push(...nodes(node, predicate))
  }
  return matches
}
const attribute = (element: Tree.Element | undefined, key: string) => element?.attrs.find(item => item.name === key)?.value
const hasClass = (element: Tree.Element, name: string) => attribute(element, 'class')?.split(/\s+/).includes(name) === true
function content(root?: Tree.Element): string {
  if (!root) return ''
  return root.childNodes.map(node => dom.isTextNode(node) ? node.value : dom.isElementNode(node) ? content(node) : '')
    .join('').replace(/\s+/g, ' ').trim()
}
const tagged = (root: Tree.ParentNode, tag: string) => nodes(root, element => element.tagName === tag)
const withClass = (root: Tree.ParentNode, name: string) => nodes(root, element => hasClass(element, name))

function posterUrl(value: string | null | undefined, page: string, directory: string, host = new URL(page).hostname) {
  if (!value) return undefined
  const url = URL.parse(value, page)
  if (url?.protocol === 'https:' && url.host === host && !url.username && !url.password &&
    url.pathname.startsWith(directory) && /\.(?:jpe?g|peg|png|webp|avif)$/i.test(url.pathname)) return url.href
}

async function documentAt(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' })
  if (!response.ok) throw new Error(`Takvim HTTP ${response.status}: ${url}`)
  return parse(await response.text())
}

function isoDay(value: string) {
  const numeric = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/.exec(value)
  const named = /^(\d{1,2})\s+([^\d]+)\s+(\d{4})$/.exec(value)
  if (!numeric && !named) return value
  const [, day, month, year] = (numeric ?? named)!
  const number = numeric ? Number(month) : months.indexOf(month.trim().toLocaleLowerCase('tr')) + 1
  return `${year}-${String(number).padStart(2, '0')}-${day.padStart(2, '0')}`
}

const clock = (value: string) => /(?:^|\s)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/.exec(value)?.slice(1).map(part => part.padStart(2, '0')).join(':')
const local = (day: string, hour: string) => `${day}T${hour}:00+03:00`
const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day
const identity = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32)

function factualEvent(entry: CalendarEntry): ImportedEvent | null {
  if (!entry.id || !entry.title || entry.title.length > 180 || !validDay(entry.day)) return null
  const lastDay = entry.lastDay || entry.day
  if (!validDay(lastDay) || lastDay < entry.day || lastDay < today) return null
  const during = entry.venue ? `${entry.venue} programında yer alan ${entry.category.toLocaleLowerCase('tr')} etkinliği.`
    : `Kurumun takviminde duyurulan ${entry.category.toLocaleLowerCase('tr')} etkinliği.`
  return { external_id: entry.id, title: entry.title, description: during, starts_at: local(entry.day, entry.time ?? '00:00'),
    ends_at: entry.endTime ? local(lastDay, entry.endTime) : `${lastDay}T23:59:59+03:00`,
    time_precision: entry.time ? entry.endTime ? 'exact' : 'start' : 'date', fee: entry.fee ?? null,
    min_age: entry.minAge ?? null, application_required: entry.openAdmission ? 'no' : 'unknown',
    requirements_status: entry.openAdmission ? 'complete' : undefined, image_url: entry.imageUrl ?? null, source_url: entry.url,
    source_category: entry.category, admission: entry.admission ?? null, venue_name: entry.venue || null,
    district_name: entry.district ?? null, venue_address: null, latitude: entry.latitude ?? null, longitude: entry.longitude ?? null }
}

function feed(calendar: Calendar): EventFeed {
  const { entries, ...details } = calendar
  return { ...details, license: null, load: async () => {
    const records = await entries()
    return { listings: records.length, events: records.map(factualEvent).filter(event => event !== null) }
  } }
}

const manisaCalendar = 'https://kultur.manisa.bel.tr/etkinlikler'
async function manisaEntries() {
  const page = await documentAt(manisaCalendar)
  const lists = withClass(page, 'event-list')
  if (!lists.length) throw new Error('Manisa takvim listesi doğrulanamadı.')
  return withClass(lists[0], 'event-card--horizontal').flatMap(card => {
    const href = attribute(tagged(card, 'a')[0], 'href')
    const id = /^\/etkinlik-detay\/(\d+)$/.exec(href ?? '')?.[1]
    const day = attribute(card, 'data-start-date')
    const lastDay = attribute(card, 'data-end-date')
    const title = content(withClass(card, 'ech__title')[0])
    const venue = content(withClass(card, 'ech__address')[0])
    const time = withClass(card, 'meta').find(item => content(withClass(item, 'label')[0]) === 'Saat')
    if (!id || !day || !href) return []
    const media = withClass(card, 'ech__media')[0]
    const imageUrl = posterUrl(attribute(media ? tagged(media, 'img')[0] : undefined, 'src'), manisaCalendar, '/uploads/events/')
    return [{ id, day, lastDay, title, venue, time: clock(time ? content(withClass(time, 'value')[0]) : ''),
      category: attribute(card, 'data-event-type') ?? 'Kültür ve sanat', url: new URL(href, manisaCalendar).href, imageUrl }]
  })
}

const libraryCalendar = 'https://www.earsiv.gov.tr/Etkinlikler.aspx'
async function libraryFeeds(cities: City[]) {
  const page = await documentAt(libraryCalendar)
  const table = nodes(page, element => attribute(element, 'id') === 'grid-basic')[0]
  if (!table) throw new Error('Ulusal kütüphane takvimi tablosu doğrulanamadı.')
  const byName = new Map(cities.map(city => [city.name.toLocaleLowerCase('tr'), city]))
  const groups = new Map<City, CalendarEntry[]>()
  for (const row of tagged(table, 'tr')) {
    const id = attribute(row, 'data-oid')
    if (!id || !/^[a-f0-9-]{36}$/i.test(id)) continue
    const [name, district, venue, start, end, category, subject] = tagged(row, 'td').map(content)
    const city = byName.get(name?.toLocaleLowerCase('tr'))
    if (!city || !category || !venue || !start || !end) continue
    const title = subject && subject.length <= 65 && !/[.!?]$/.test(subject) ? subject : `${category} · ${venue}`
    const entries = groups.get(city) ?? []
    entries.push({ id, title, day: isoDay(start), lastDay: isoDay(end), category, district,
      venue: district ? `${venue} · ${district}` : venue, url: libraryCalendar + '#grid-basic' })
    groups.set(city, entries)
  }
  return [...groups].map(([city, entries]) => feed({ source: 'ktb-library-' + city.code,
    sourceName: 'Kütüphaneler ve Yayımlar Genel Müdürlüğü', cityCode: city.code, city: city.name,
    institutionName: 'Kütüphaneler ve Yayımlar Genel Müdürlüğü', institutionUrl: 'https://kygm.ktb.gov.tr/',
    completeSnapshot: false, entries: async () => entries }))
}

const eskisehirCalendar = 'https://tiyatro.eskisehir.bel.tr/oyuntakvimi.php'
async function eskisehirEntries() {
  const page = await documentAt(eskisehirCalendar)
  const programs = withClass(page, 'modal').filter(element => /^u\d+$/.test(attribute(element, 'id') ?? ''))
  if (!programs.length) throw new Error('Eskişehir oyun programı doğrulanamadı.')
  const titleKey = (title: string) => title.trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('tr')
  const repertoire = withClass(page, 'imageflow').flatMap(section => tagged(section, 'img'))
  const posters = new Map<string, { url: string; imageUrl: string }>()
  for (const image of repertoire) {
    const title = attribute(image, 'alt')
    const details = attribute(image, 'longdesc')
    const imageUrl = posterUrl(attribute(image, 'src'), eskisehirCalendar, '/oynimgnew/')
    if (title && imageUrl && details && /^oyundetay\.php\?oyunumuz=\d+$/.test(details)) {
      posters.set(titleKey(title), { url: new URL(details, eskisehirCalendar).href, imageUrl })
    }
  }
  return programs.flatMap(program => {
    const match = /^(\d{2}-\d{2}-\d{4}) Tarihli Oyun Programımız/.exec(content(withClass(program, 'modal-title')[0]))
    if (!match) return []
    const day = isoDay(match[1])
    return tagged(program, 'tr').flatMap(row => {
      const cells = row.childNodes.filter(dom.isElementNode).filter(cell => hasClass(cell, 'oyunlar_sty'))
      if (cells.length !== 3) return []
      const [hour, title, venue] = cells.map(content)
      const time = clock(hour)
      return [{ id: identity(day, hour, title, venue), day, time, title, venue, category: 'Tiyatro',
        url: eskisehirCalendar, ...posters.get(titleKey(title)) }]
    })
  })
}

const adanaCalendar = 'https://sehirtiyatrosu.adana.bel.tr/etkinlikler'
async function adanaEntries() {
  const page = await documentAt(adanaCalendar)
  const list = nodes(page, element => attribute(element, 'id') === 'eventList')[0]
  if (!list) throw new Error('Adana oyun programı doğrulanamadı.')
  return withClass(list, 'event-item').flatMap(card => {
    const [dayElement] = withClass(card, 'event-date')[0]?.childNodes.filter(dom.isElementNode) ?? []
    const length = content(dayElement)
    const month = attribute(card, 'data-month')
    const url = attribute(tagged(card, 'a')[0], 'href')
    const title = content(tagged(card, 'h4')[0])
    const info = content(tagged(card, 'p')[0])
    const age = Number(/^(\d{1,2})\+/.exec(content(withClass(card, 'badge')[0]))?.[1])
    if (!/^\d{4}-\d{2}$/.test(month ?? '') || !/^\d{1,2}$/.test(length) || !url ||
      !/^https:\/\/sehirtiyatrosu\.adana\.bel\.tr\/oyunlarimiz\/\d+$/.test(url)) return []
    const day = month + '-' + length.padStart(2, '0')
    const time = clock(info)
    const venue = info.replace(/^\d{1,2}[:.]\d{2}\s*/, '').trim()
    const category = attribute(card, 'data-category') === 'çocuk' ? 'Çocuk tiyatrosu' : 'Tiyatro'
    const imageUrl = posterUrl(attribute(withClass(card, 'event-img')[0], 'src'), adanaCalendar, '/uploads/afis/')
    return [{ id: identity(day, time ?? '', url, venue), day, time, title, venue, category, url,
      minAge: Number.isFinite(age) ? age : undefined, imageUrl }]
  })
}

const konyaCalendar = 'https://www.konya.bel.tr/etkinlik'
const konyaDetails = z.object({ props: z.object({ pageProps: z.object({
  event: z.object({ id: z.number().int(), venueName: z.string().nullish(),
    price: z.object({ tr: z.string().nullish() }).nullish(), posterUrl: z.string().nullish() }),
  sessions: z.array(z.object({ id: z.number().int(), eventId: z.number().int(), startedAt: z.string(), endedAt: z.string().nullish() })),
}) }) })

function konyaFee(html: string | null | undefined): Pick<CalendarEntry, 'fee' | 'admission'> {
  const text = content(tagged(parse(html ?? ''), 'body')[0]).toLocaleLowerCase('tr')
  if (/^ücretsiz[.!]?$/.test(text)) return { fee: 0, admission: 'Ücretsiz' }
  const money = (value: string) => Number(value.replace(',', '.'))
  const direct = /^(\d+(?:[.,]\d{1,2})?)\s*(?:tl|₺)$/.exec(text)
  if (direct) return { fee: money(direct[1]) }
  const tiers = [...text.matchAll(/(yetişkin|tam|öğrenci|çocuk)\s*:\s*(\d+(?:[.,]\d{1,2})?)\s*(?:tl|₺)/g)]
  if (!tiers.length) return {}
  const standard = tiers.find(([,label]) => label === 'yetişkin' || label === 'tam')
  const admission = tiers.map(([,label,value]) => `${label[0].toLocaleUpperCase('tr')}${label.slice(1)} ${money(value).toLocaleString('tr-TR')} TL`).join(' · ')
  return { fee: standard ? money(standard[2]) : undefined, admission }
}

async function konyaSessions(entry: CalendarEntry): Promise<CalendarEntry[]> {
  try {
    const official = new URL(entry.url)
    official.hostname = 'www.kultursanatkonya.com'
    const page = await documentAt(official.href)
    const data = nodes(page, item => item.tagName === 'script' && attribute(item, 'id') === '__NEXT_DATA__')[0]
    const raw = data?.childNodes.find(dom.isTextNode)?.value
    if (!raw) return [entry]
    const decoded = konyaDetails.safeParse(JSON.parse(raw))
    if (!decoded.success) return [entry]
    const { event, sessions } = decoded.data.props.pageProps
    if (event.id !== Number(official.pathname.split('/').at(-1))) return [entry]
    const imageUrl = posterUrl(event.posterUrl, official.href, '/wwwkultursanatkonyacom/posters/', 'sepet.konya.bel.tr')
    const enriched = { ...entry, url: official.href, imageUrl }
    const exact = sessions.filter(item => item.eventId === event.id && item.startedAt.slice(0, 10) === entry.day)
      .sort((a,b) => a.startedAt.localeCompare(b.startedAt) || a.id-b.id)
      .map((item,index) => ({ ...enriched, id: index ? identity(entry.id, String(item.id)) : entry.id,
        venue: event.venueName?.trim() || entry.venue, time: clock(item.startedAt.slice(11)),
        lastDay: item.endedAt?.slice(0, 10), endTime: clock(item.endedAt?.slice(11) ?? ''), ...konyaFee(event.price?.tr) }))
    return exact.length ? exact : [enriched]
  } catch {
    return [entry]
  }
}

async function konyaEntries() {
  const page = await documentAt(konyaCalendar)
  const nextPages = withClass(page, 'page-link').flatMap(link => {
    const href = attribute(link, 'href') ?? ''
    const match = /^https:\/\/www\.konya\.bel\.tr\/etkinlik\?sayfa=([2-9]|\d{2})$/.exec(href)
    return match ? [href] : []
  })
  const additional = []
  for (const url of [...new Set(nextPages)].slice(0, 4)) additional.push(await documentAt(url))
  const cards = [page, ...additional].flatMap(doc => withClass(doc, 'tiyatro-card'))
  if (!cards.length) throw new Error('Konya etkinlik listesi doğrulanamadı.')
  const entries = cards.flatMap(card => {
    const url = attribute(tagged(card, 'a')[0], 'href')
    const day = isoDay(content(withClass(card, 'date')[0]))
    const title = content(tagged(card, 'h3')[0])
    const category = content(withClass(card, 'tag')[0])
    if (!url || !/^https:\/\/kultursanatkonya\.com\/etkinlikler\/[a-z0-9-]+\/\d+$/i.test(url) || !category) return []
    return [{ id: identity(url, day), day, title, category, url }]
  })
  const distinct = [...new Map(entries.filter(entry => entry.day >= today).map(entry => [entry.id, entry])).values()]
  const results: CalendarEntry[] = []
  for (let offset = 0; offset < distinct.length; offset += 3) {
    results.push(...(await Promise.all(distinct.slice(offset, offset + 3).map(konyaSessions))).flat())
  }
  return results
}

export function reviewedCalendarFeeds(programs: Program[]) {
  return programs.map(({ url, sessions, ...program }) => feed({ ...program, entries: async () =>
    sessions.map(session => ({ ...session, url: session.url ?? url,
      id: identity(session.title, session.day, session.time ?? '', session.identityVenue ?? session.venue) })) }))
}

export async function publicCalendarFeeds(cities: City[], sync: (feed: EventFeed) => Promise<void>, openFeeds: EventFeed[]) {
  await sync(feed({ source: 'manisa-municipal-calendar', sourceName: 'Manisa Kültür ve Sanat Takvimi',
    cityCode: '45', city: 'Manisa', institutionName: 'Manisa Büyükşehir Belediyesi',
    institutionUrl: 'https://www.manisa.bel.tr/', entries: manisaEntries }))
  const publicFeeds = [
    feed({ source: 'eskisehir-city-theatre', sourceName: 'Eskişehir Şehir Tiyatroları Oyun Programı', cityCode: '26',
      city: 'Eskişehir', institutionName: 'Eskişehir Büyükşehir Belediyesi Şehir Tiyatroları',
      institutionUrl: 'https://tiyatro.eskisehir.bel.tr/', completeSnapshot: false, entries: eskisehirEntries }),
    feed({ source: 'adana-city-theatre', sourceName: 'Adana Şehir Tiyatrosu Gösterim Takvimi', cityCode: '01', city: 'Adana',
      institutionName: 'Adana Büyükşehir Belediyesi Şehir Tiyatrosu', institutionUrl: 'https://sehirtiyatrosu.adana.bel.tr/',
      completeSnapshot: false, entries: adanaEntries }),
    feed({ source: 'konya-municipal-calendar', sourceName: 'Konya Büyükşehir Belediyesi Etkinlik Takvimi', cityCode: '42',
      city: 'Konya', institutionName: 'Konya Büyükşehir Belediyesi', institutionUrl: 'https://www.konya.bel.tr/',
      completeSnapshot: false, entries: konyaEntries }),
  ]
  const library = libraryFeeds(cities).then(async feeds => { for (const item of feeds) await sync(item) }).catch(error => {
    console.error('Ulusal kütüphane takvimi:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  const announcements = reviewedCalendarFeeds(reviewedPrograms)
  await Promise.all([...openFeeds, ...publicFeeds, ...announcements].map(sync).concat(library))
}
