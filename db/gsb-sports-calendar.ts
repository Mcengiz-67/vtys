import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { parse } from 'parse5'
import type { DefaultTreeAdapterTypes as Tree } from 'parse5'
import readExcel from 'read-excel-file/node'
import type { EventFeed, ImportedEvent } from './sync-live-events.ts'

const registry = 'https://www.gsb.gov.tr/tr/sayfa/5037-tasra-teskilati'
const tr = (value: string) => value.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/\p{Diacritic}/gu, '')
const key = (value: string) => tr(value).replace(/[^a-z0-9]/g, '')
const months = 'ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik'.split(' ')
type City = { code: string; name: string }
type Cell = unknown
type Scheduled = { title: string; day: string; lastDay?: string; time?: string; end?: string;
  venue: string; district?: string; category?: string; note?: string; image?: string }
type ReviewedSchedule = Scheduled & { source: string }

const manisaChessVenue = 'GSB 75. Yıl Gençlik Merkezi'
const provinceAnnouncements: Record<string, ReviewedSchedule[]> = {
  '27': [
    { title: 'Halter Gençler A-B İl Birinciliği', day: '2027-01-12', lastDay: '2027-01-14', category: 'Halter',
      venue: 'Gaziantep Çok Amaçlı Spor Salonu Halter Antrenman Salonu',
      source: 'https://gaziantep.gsb.gov.tr/Duyuru/306280/halter-gencler-a-b-kizlar-erkekler-il-birinciligi.aspx' },
    { title: 'Yüzme Gençler A Grup Birinciliği', day: '2027-01-15', lastDay: '2027-01-17', category: 'Yüzme', venue: 'Gaziantep Olimpik Yüzme Havuzu',
      note: 'Okul takımı ve ferdi sporcu kayıtları için 14 Ocak 2027 saat 15.00 son başvuru.',
      source: 'https://gaziantep.gsb.gov.tr/Duyuru/306266/yuzme-gencler-a-gaziantep-grup-birinciligi.aspx' },
  ],
  '45': [
    { title: 'Manisa Küçükler (9-12 Yaş) Satranç İl Birinciliği', day: '2026-12-19', lastDay: '2026-12-20', category: 'Satranç', district: 'Yunusemre',
      venue: manisaChessVenue, source: 'https://manisa.tsf.org.tr/turnuva-haberleri',
      image: 'https://manisa.tsf.org.tr/images/2026-2027/turnuva-afisleri/9-12_ya.jpg' },
    { title: 'Manisa Yıldızlar (13-18 Yaş) Satranç İl Birinciliği', day: '2026-12-26', lastDay: '2026-12-27', category: 'Satranç', district: 'Yunusemre',
      venue: manisaChessVenue, source: 'https://manisa.tsf.org.tr/turnuvalar/turnuva-haberleri/1304-manisa-yildizlar-13-18-yas-il-birinciligi',
      image: 'https://manisa.tsf.org.tr/images/2026-2027/turnuva-afisleri/yldzlar.jpg' },
    { title: 'Türkiye Kupası Satranç Manisa İl Birinciliği', day: '2027-01-02', lastDay: '2027-01-03', category: 'Satranç', district: 'Yunusemre',
      venue: manisaChessVenue, note: 'TSF lisansı gerekir. Son başvuru 1 Ocak saat 13.00.',
      source: 'https://manisa.tsf.org.tr/images/2026-2027/MANSA_TRKYE_KUPASI_SATRAN_MANSA_L_BRNCL_YNERGES.pdf',
      image: 'https://manisa.tsf.org.tr/images/2026-2027/TRKYE_KUPASI.png' },
    { title: 'Gençler Manisa Satranç İl Birinciliği', day: '2027-01-09', lastDay: '2027-01-10', category: 'Satranç', district: 'Yunusemre',
      venue: manisaChessVenue, note: 'TSF lisansı gerekir. Son başvuru 8 Ocak saat 13.00.',
      source: 'https://manisa.tsf.org.tr/images/2026-2027/MANSA_GENLER_SATRAN_MANSA_L_BRNCL_YNERGES.pdf',
      image: 'https://manisa.tsf.org.tr/images/2026-2027/WhatsApp_Image_2026-12-06_at_10.58.22.jpeg' },
    { title: 'Hızlı Satranç Manisa İl Birinciliği', day: '2027-01-16', category: 'Satranç', district: 'Yunusemre',
      venue: manisaChessVenue, note: 'TSF lisansı gerekir. Son başvuru 15 Ocak saat 13.00.',
      source: 'https://manisa.tsf.org.tr/images/2026-2027/MANSA_HIZLI_SATRAN_MANSA_L_BRNCL_YNERGES.pdf',
      image: 'https://manisa.tsf.org.tr/images/2026-2027/WhatsApp_Image_2026-12-06_at_12.09.14.jpeg' },
  ],
}

const value = (cell: Cell) => typeof cell === 'string' || typeof cell === 'number' ? String(cell).replace(/\s+/g, ' ').trim() : ''
function text(node: Tree.Node): string {
  return 'value' in node ? node.value : 'childNodes' in node ? node.childNodes.map(text).join(' ') : ''
}

async function responseAt(url: URL) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(14000) })
  if (!response.ok) throw new Error(`${url.hostname} HTTP ${response.status}`)
  return response
}

async function links(page: URL) {
  const document = parse(await (await responseAt(page)).text())
  const items: { url: URL; title: string }[] = []
  function walk(node: Tree.Node) {
    if ('tagName' in node && node.tagName === 'a') {
      const href = node.attrs.find(attr => attr.name === 'href')?.value
      const url = href && URL.parse(href, page)
      if (url && url.protocol === 'https:' && !url.username && !url.password && url.host.endsWith('.gsb.gov.tr')) {
        items.push({ url, title: text(node).replace(/\s+/g, ' ').trim() })
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(walk)
  }
  walk(document)
  return items
}

function dateOf(day: string, month: string, year: string) {
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const parsed = new Date(date)
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(date) ? date : undefined
}

function days(cell: Cell): { day: string; lastDay?: string }[] {
  if (cell instanceof Date && cell.getUTCFullYear() >= 2000) return [{ day: cell.toISOString().slice(0, 10) }]
  const label = tr(value(cell))
  const numeric = [...label.matchAll(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/g)]
  const named = [...label.matchAll(new RegExp(`\\b(\\d{1,2}(?:\\s*[-/]\\s*\\d{1,2})*)\\s+(${months.join('|')})\\s+(20\\d{2})\\b`, 'g'))]
  if (numeric.length) {
    const day = dateOf(...numeric[0].slice(1, 4) as [string, string, string])
    const lastDay = numeric[1] && dateOf(...numeric[1].slice(1, 4) as [string, string, string])
    return day ? [{ day, lastDay }] : []
  }
  if (!named.length) return []
  const [, list, month, year] = named[0]
  const listDays = list.split(/\s*[-/]\s*/)
  const day = dateOf(listDays[0], String(months.indexOf(month) + 1), year)
  if (!day) return []
  if (named.length === 2) {
    const [, end, endMonth, endYear] = named[1]
    return [{ day, lastDay: dateOf(end, String(months.indexOf(endMonth) + 1), endYear) }]
  }
  if (list.includes('/')) return listDays.flatMap(number => {
    const date = dateOf(number, String(months.indexOf(month) + 1), year)
    return date ? [{ day: date }] : []
  })
  return [{ day, lastDay: listDays.length === 2 ? dateOf(listDays[1], String(months.indexOf(month) + 1), year) : undefined }]
}

function hour(cell: Cell) {
  if (cell instanceof Date && cell.getUTCFullYear() < 1901) return cell.toISOString().slice(11, 16)
  const found = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(value(cell))
  return found ? `${found[1].padStart(2, '0')}:${found[2]}` : undefined
}

const fixture = (home: string, guest: string) => [home, guest].filter(Boolean).join(' – ')

function tableEvents(rows: Cell[][]) {
  const events: Scheduled[] = []
  const columns = (labels: string[]) => ({
    day: labels.findIndex(label => ['tarih', 'mactarihi', 'musabakatarihi'].includes(label)),
    time: labels.findIndex(label => ['baslama', 'baslamasaati', 'saat', 'macsaati'].includes(label)),
    end: labels.findIndex(label => ['bitis', 'bitissaati'].includes(label)),
    title: labels.findIndex(label => ['faaliyetadi', 'musabakaadi', 'aciklama'].includes(label)),
    venue: labels.findIndex(label => ['tesis', 'faaliyetyeri', 'musabakayeri', 'musabakaninoynandigiilcevestadadi'].includes(label)),
    district: labels.indexOf('ilce'), category: labels.findIndex(label => ['bransi', 'brans', 'faaliyet', 'kategorisi'].includes(label)),
    home: labels.indexOf('takim1'), guest: labels.indexOf('takim2'),
  })
  let current = columns([]), currentDay: ReturnType<typeof days> = []
  for (const row of rows) {
    const header = columns(row.map(cell => key(value(cell))))
    if (header.day >= 0 && header.title >= 0 && header.venue >= 0) {
      current = header
      currentDay = []
      continue
    }
    if (current.day < 0) continue
    const date = row[current.day]
    if (date instanceof Date || value(date) !== '') currentDay = days(date)
    const venue = value(row[current.venue])
    const opponents = current.day === 3 && current.title === 1
      ? fixture(value(row[1]), value(row[2])) : fixture(value(row[current.home]), value(row[current.guest]))
    const title = current.day === 3 && current.title === 1 ? opponents : value(row[current.title])
    if (!venue || !title || title === '0') continue
    for (const day of currentDay) events.push({ ...day, title, venue, district: value(row[current.district]),
      category: value(row[current.category]), note: opponents !== title ? opponents : undefined,
      time: hour(row[current.time]), end: hour(row[current.end]) })
  }
  return events
}

function izmirEvents(rows: Cell[][]) {
  const events: Scheduled[] = []
  let venue = ''
  for (const [date, time, home, guest, label] of rows) {
    const name = value(date)
    if (name && ![time, home, guest, label].some(cell => cell != null)) {
      if (/salonu|sahasi|stadi|pisti|merkezi|havuzu|uyolu|yolu|parkur|kort/i.test(tr(name))) venue = name
      continue
    }
    const title = fixture(value(home), value(guest))
    if (!venue || !title || !value(label)) continue
    for (const day of days(date)) events.push({ ...day, title, venue, time: hour(time), category: value(label) })
  }
  return events
}

function imported(row: Scheduled, source: string, today: string): ImportedEvent | undefined {
  const { day, time, end, venue, district, title, category, note } = row
  const lastDay = row.lastDay ?? day
  if (lastDay < today || lastDay < day || title.length > 180 || venue.length > 240) return
  const preciseEnd = Boolean(time && end && (day !== lastDay || time < end))
  return { external_id: createHash('sha256').update([day, time, tr(title), tr(venue)].join('|')).digest('hex').slice(0, 32),
    title, description: [`Gençlik ve Spor İl Müdürlüğü programı · ${venue}`, category, note].filter(Boolean).join('\n'),
    starts_at: `${day}T${time ?? '00:00'}:00+03:00`, ends_at: `${lastDay}T${preciseEnd ? end + ':00' : '23:59:59'}+03:00`,
    time_precision: preciseEnd ? 'exact' : time ? 'start' : 'date', venue_name: venue, district_name: district || null,
    source_url: source, source_category: category || 'Spor', fee: null, min_age: null, application_required: 'unknown',
    admission: 'Katılım koşulları için resmî müsabaka duyurusunu kontrol edin.', image_url: row.image ?? null,
    venue_address: null, latitude: null, longitude: null }
}

const bulletin = /haftalik|spor bulteni|faaliyet programi|fikstur|musabaka programi/
async function loadSports(city: City, home: URL, reviewed: ReviewedSchedule[]) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
  const month = Number(today.slice(5, 7))
  const recentMonths = [months[month - 1], months[month % 12], months[(month + 10) % 12]]
  const homeLinks = await links(home)
  const schoolPages = homeLinks.filter(link => link.url.host === home.host && /^\/Sayfalar\/\d+\//i.test(link.url.pathname) &&
    /^(?:(?:okul sporlari )?duyurular|(?:il|ilce) musabakalari|musabakalar.*duyurular)/.test(tr(link.title)))
  const attachments = new Map<string, string>()
  const pages = [homeLinks, ...(await Promise.allSettled([...new Set(schoolPages.map(link => link.url.href))]
    .map(url => links(new URL(url))))).flatMap(result => result.status === 'fulfilled' ? [result.value] : [])]
  const fixed = new Map<string, URL>()
  for (const page of pages) for (const link of page) {
    if (link.url.host !== home.host) continue
    if (/\.xlsx$/i.test(link.url.pathname) && recentMonths.some(month => tr(decodeURIComponent(link.url.pathname)).includes(month))) {
      attachments.set(link.url.href, link.url.href)
    }
    if (!/^\/(?:Duyuru|HaberDetaylari\/1)\/\d+\//i.test(link.url.pathname)) continue
    const title = tr(`${link.title} ${link.url.pathname.replaceAll('-', ' ')}`)
    if (bulletin.test(title) && (recentMonths.some(month => title.includes(month)) ||
      title.includes(today.slice(0, 4)))) fixed.set(link.url.href, link.url)
  }
  for (const url of fixed.values()) {
    for (const file of await links(url).catch(() => [])) {
      if (file.url.host === home.host && /\.xlsx$/i.test(file.url.pathname)) attachments.set(file.url.href, url.href)
    }
  }
  const events = reviewed.flatMap(row => {
    const record = imported(row, row.source, today)
    return record ? [record] : []
  })
  for (const [url, source] of attachments) {
    const response = await responseAt(new URL(url)).catch(() => undefined)
    if (!response || Number(response.headers.get('content-length')) > 8_000_000) continue
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length > 8_000_000 || bytes.toString('hex', 0, 4) !== '504b0304') continue
    const sheets = await readExcel(bytes).catch(() => [])
    for (const sheet of sheets) {
      if (/il disi/.test(tr(sheet.sheet)) || sheet.data.slice(0, 4).some(row => row.some(cell => /il disi haftalik/.test(tr(value(cell)))))) continue
      const found = tableEvents(sheet.data)
      const rows = !found.length && city.code === '35' ? izmirEvents(sheet.data) : found
      events.push(...rows.flatMap(row => {
        const record = imported(row, source, today)
        return record ? [record] : []
      }))
    }
  }
  return { listings: attachments.size + new Set(reviewed.map(row => row.source.replace(/#page=\d+$/, ''))).size, events }
}

export async function gsbSportsFeeds(cities: City[]): Promise<EventFeed[]> {
  const review = JSON.parse(await readFile(new URL('./gsb-reviewed-schedules.json', import.meta.url), 'utf8')) as Record<string, ReviewedSchedule[]>
  const byName = new Map(cities.map(city => [key(city.name), city]))
  const homes = new Map<City, URL>()
  for (const link of await links(new URL(registry))) {
    const match = /^(.+?)\s+genclik ve spor il mudurlugu\b/.exec(tr(link.title))
    const city = match ? byName.get(key(match[1])) : undefined
    if (city && link.url.pathname === '/') homes.set(city, link.url)
  }
  if (homes.size !== cities.length) throw new Error(`GSB dizininde ${homes.size}/${cities.length} il doğrulandı.`)
  return [...homes].map(([city, home]) => ({ source: `gsb-spor-${city.code}`,
    sourceName: `${city.name} Gençlik ve Spor İl Müdürlüğü`, cityCode: city.code, city: city.name,
    institutionName: `${city.name} Gençlik ve Spor İl Müdürlüğü`, institutionUrl: home.href, license: null,
    completeSnapshot: false, categoryName: 'Spor', load: () => loadSports(city, home,
      [...(review[city.code] ?? []), ...(provinceAnnouncements[city.code] ?? [])]) }))
}
