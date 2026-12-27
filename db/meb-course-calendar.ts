import { parse } from 'parse5'
import type { DefaultTreeAdapterTypes as Tree } from 'parse5'
import type { EventFeed, ImportedEvent } from './sync-live-events.ts'

const coursePage = 'https://e-yaygin.meb.gov.tr/pageKurslar.aspx'
type City = { code: string; name: string }

function elements(parent: Tree.ParentNode, selector: (element: Tree.Element) => boolean): Tree.Element[] {
  const matched: Tree.Element[] = []
  for (const node of parent.childNodes) {
    if (!('tagName' in node)) continue
    if (selector(node)) matched.push(node)
    matched.push(...elements(node, selector))
  }
  return matched
}

const attr = (element: Tree.Element | undefined, name: string) => element?.attrs.find(item => item.name === name)?.value
const hasClass = (element: Tree.Element, name: string) => attr(element, 'class')?.split(/\s+/).includes(name) === true
function text(element: Tree.ParentNode): string {
  return element.childNodes.map(node => 'value' in node ? node.value : 'childNodes' in node ? text(node) : '')
    .join('').replace(/\s+/g, ' ').trim()
}

function localDay(date: string) {
  const parts = /^(\d{2})[/.](\d{2})[/.](\d{4})$/.exec(date)
  if (!parts) return undefined
  const day = `${parts[3]}-${parts[2]}-${parts[1]}`
  const parsed = new Date(day)
  if (Number.isFinite(+parsed) && parsed.toISOString().startsWith(day)) return day
}

function courseRows(grid: Tree.Element, city: City, today: string) {
  const rows = elements(grid, row => row.tagName === 'tr' && (hasClass(row, 'rgRow') || hasClass(row, 'rgAltRow')))
  const events: ImportedEvent[] = []
  const ids: string[] = []
  for (const row of rows) {
    const [, id, title, province, district, school, format, place, from, to, hours, quota] = row.childNodes
      .flatMap(node => 'tagName' in node && node.tagName === 'td' ? [text(node)] : [])
    if (!/^[1-9]\d+$/.test(id ?? '') || !to) {
      throw new Error(`${city.name}: MEB kurs tablosunda beklenmeyen kayıt.`)
    }
    ids.push(id)
    // The form appends national distance courses to each province search.
    if (!province && /uzaktan/i.test(format)) continue
    if (province?.toLocaleLowerCase('tr') !== city.name.toLocaleLowerCase('tr')) {
      throw new Error(`${city.name}: MEB farklı bir ilin kursunu döndürdü.`)
    }
    const start = localDay(from), end = localDay(to)
    if (!title || title.length > 180 || !school || !/halk eğitimi? merkezi/u.test(school.toLocaleLowerCase('tr')) ||
      !start || !end || start > end || end < today) continue
    const admission = `Kurs no ${id}. Başvuru ve katılım şartları için e-Yaygın kaydını kontrol edin.`
    const location = !place || /^halk eğitimi? merkezi(?: binası)?$/u.test(place.toLocaleLowerCase('tr')) ? school : place
    const description = [school, format, hours && `Toplam ders saati: ${hours}`, quota && `Kayıtlı kişi / kontenjan: ${quota}`, admission]
      .filter(Boolean).join('\n')
    events.push({ external_id: id, title, description, starts_at: `${start}T00:00:00+03:00`,
      ends_at: `${end}T23:59:59+03:00`, time_precision: 'date', source_url: coursePage,
      source_category: 'Halk eğitimi kursu', district_name: district, venue_name: location, venue_address: null,
      fee: null, min_age: null, application_required: 'yes', admission, image_url: null, latitude: null, longitude: null })
  }
  return { ids, events }
}

function publicForm(document: Tree.Document) {
  const fields = new URLSearchParams()
  for (const field of elements(document, node => node.tagName === 'input')) {
    const name = attr(field, 'name')
    if (name && !/^(?:button|checkbox|radio|submit)$/i.test(attr(field, 'type') ?? '')) {
      fields.append(name, attr(field, 'value') ?? '')
    }
  }
  if (!fields.has('__VIEWSTATE') || !fields.has('cmbKursIlKodu_ClientState')) throw new Error('MEB kurs sorgu formu bulunamadı.')
  return fields
}

async function loadCourses(city: City) {
  const page = await fetch(coursePage, { signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!page.ok) throw new Error(`MEB kurs sorgusu HTTP ${page.status}.`)
  let document = parse(await page.text())
  const cookies = new Map<string, string>()
  function rememberCookies(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const value = header.split(';', 1)[0]
      cookies.set(value.slice(0, value.indexOf('=')), value)
    }
  }
  rememberCookies(page)
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
  const ids = new Set<string>()
  const events: ImportedEvent[] = []
  let next = ''
  do {
    const fields = publicForm(document)
    fields.set('__EVENTTARGET', next)
    fields.set('__EVENTARGUMENT', '')
    fields.set('cmbKursIlKodu', city.name)
    fields.set('cmbKursIlKodu_ClientState', JSON.stringify({ logEntries: [], value: city.code, text: city.name,
      enabled: true, checkedIndices: [], checkedItemsTextOverflows: false }))
    if (!next) fields.set('btnSearch', 'Kursları Listele')
    const response = await fetch(coursePage, { method: 'POST', body: fields, redirect: 'error', signal: AbortSignal.timeout(25000),
      headers: { cookie: [...cookies.values()].join('; '), origin: new URL(coursePage).origin, referer: coursePage } })
    if (!response.ok) throw new Error(`MEB kurs sonucu HTTP ${response.status}.`)
    rememberCookies(response)
    document = parse(await response.text())
    const grid = elements(document, node => attr(node, 'id') === 'rgKurslar_ctl00')[0]
    if (!grid) throw new Error('MEB kurs sonuç tablosu bulunamadı.')
    const result = courseRows(grid, city, today)
    if (result.ids.some(id => ids.has(id))) throw new Error('MEB sayfalama tekrarlayan kurslar döndürdü.')
    result.ids.forEach(id => ids.add(id))
    events.push(...result.events)
    const nextButton = elements(document, node => hasClass(node, 'rgPageNext') &&
      (attr(node, 'name')?.startsWith('rgKurslar$') ?? false))[0]
    const handler = attr(nextButton, 'onclick')
    next = handler?.startsWith('return false') ? '' : /^rgKurslar\$[a-z0-9$]+$/i.test(attr(nextButton, 'name') ?? '')
      ? attr(nextButton, 'name')! : ''
  } while (next)
  return { listings: ids.size, events }
}

export function mebCourseFeeds(cities: City[]): EventFeed[] {
  return cities.map(city => ({ source: `meb-halk-egitimi-${city.code}`, sourceName: 'MEB e-Yaygın Halk Eğitimi Kursları',
    cityCode: city.code, city: city.name, institutionName: `${city.name} Halk Eğitimi Merkezleri`,
    institutionUrl: coursePage, license: null, completeSnapshot: false, categoryName: 'Eğitim ve kurslar', load: () => loadCourses(city) }))
}
