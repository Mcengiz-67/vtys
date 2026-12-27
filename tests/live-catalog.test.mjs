import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'

const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173'
const url = path => new URL('/api/v1' + path, origin)
const request = path => fetch(url(path), { signal: AbortSignal.timeout(10000) })
async function json(path) {
  const response = await request(path)
  assert.equal(response.status, 200, path)
  return response.json()
}

test('Canlı katalog 81 il, şehir ayrımı ve kaynak bilgili etkinlik detayını sunar', async () => {
  const { items: cities } = await json('/cities')
  assert.equal(cities.length, 81)
  assert.deepEqual(cities.map(city => Number(city.code)).sort((a, b) => a - b), Array.from({ length: 81 }, (_, i) => i + 1))
  const { items: allDistricts } = await json('/districts')
  assert.equal(allDistricts.length, 973)
  assert.equal(new Set(allDistricts.map(district => district.city_id)).size, 81)
  const istanbul = cities.find(city => city.code === '34')
  const { items: districts } = await json('/districts?cityId=' + istanbul.id)
  assert.equal(districts.length, 39)
  assert.ok(districts.every(district => district.city_id === istanbul.id))
  for (const [code, name] of [['16', 'Bursa'], ['35', 'İzmir']]) {
    const city = cities.find(item => item.code === code)
    assert.equal(city.name, name)
    const { items, total } = await json('/events?' + new URLSearchParams({
      cityId: city.id, q: `${name} Büyükşehir Belediyesi`,
    }))
    assert.ok(total > 0, name)
    assert.ok(items.every(event => event.city_id === city.id && !event.demo), name)
    const withPhoto = items.find(event => event.image_url)
    assert.ok(withPhoto, name)
    const event = await json('/events/' + withPhoto.id)
    assert.ok(event.description.trim() && event.source_name && event.source_url && event.license_url)
    assert.equal(new URL(event.image_url).protocol, 'https:')
    assert.ok(Object.hasOwn(event, 'fee_minor'))
    console.log(`${name}: ${total} gerçek seans, görselli ve kaynak atıflı detay.`)
  }

  const demoId = createHash('md5').update('sana-demo:event:1').digest('hex')
    .replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5')
  assert.equal((await request('/events/' + demoId)).status, 404)
  const manisa = cities.find(city => city.code === '45')
  const { items } = await json('/events?cityId=' + manisa.id)
  assert.ok(items.every(event => !event.demo && event.city_name === 'Manisa'))
})

test('İstanbul kaynak seansları doğrulanmış mekân ilçelerine göre filtrelenir',
  { skip: process.env.VERIFY_BUBILET_DISTRICTS !== '1' }, async () => {
    const { items: cities } = await json('/cities')
    const city = cities.find(item => item.code === '34')
    const { items: districts } = await json('/districts?cityId=' + city.id)
    for (const expected of ['Kadıköy', 'Beyoğlu', 'Sarıyer', 'Zeytinburnu']) {
      const district = districts.find(item => item.name === expected)
      assert.ok(district, expected)
      const { items } = await json('/events?' + new URLSearchParams({
        cityId: city.id, districtId: district.id, q: 'Bubilet',
      }))
      const { items: districtOnly } = await json('/events?' + new URLSearchParams({
        districtId: district.id, q: 'Bubilet',
      }))
      assert.ok(items.length, expected)
      assert.deepEqual(districtOnly.map(event => event.id), items.map(event => event.id), expected)
      assert.ok(items.every(event => event.city_id === city.id && event.district_id === district.id &&
        event.district_name === expected && event.source_name === 'Bubilet' && !event.demo), expected)
      const detail = await json('/events/' + items[0].id)
      assert.equal(detail.district_name, expected)
    }
  })

test('Kamu takvimleri etkinlik afişlerini, Konya ücretini ve saati belirsiz kütüphane tarihini aktarır',
  { skip: process.env.VERIFY_PUBLIC_CALENDARS !== '1' }, async () => {
    const { items: cities } = await json('/cities')
    const cityId = code => cities.find(city => city.code === code).id
    const events = async (code, query) => (await json('/events?' + new URLSearchParams({
      cityId: cityId(code), ...(query ? { q: query } : {}),
    }))).items

    const manisa = await events('45', 'Manisa Büyükşehir Belediyesi')
    const performance = manisa.find(event => event.source === 'manisa-municipal-calendar')
    assert.ok(performance && performance.venue_name)
    assert.equal(performance.time_precision, 'start')
    assert.equal(new URL(performance.source_url).hostname, 'kultur.manisa.bel.tr')
    assert.equal(new URL(performance.image_url).hostname, 'kultur.manisa.bel.tr')
    assert.match(new URL(performance.image_url).pathname, /^\/uploads\/events\//)
    const otherPlay = manisa.find(event => event.source === performance.source && event.title !== performance.title)
    if (otherPlay) {
      assert.ok(otherPlay.image_url)
      assert.notEqual(otherPlay.image_url, performance.image_url)
    }
    const detail = await json('/events/' + performance.id)
    assert.equal(detail.image_url, performance.image_url)

    const konya = await events('42', 'Konya Büyükşehir Belediyesi')
    assert.ok(konya.some(event => event.source === 'konya-municipal-calendar' &&
      event.time_precision === 'exact' && event.fee_minor > 0 && event.admission &&
      event.image_url && new URL(event.image_url).hostname === 'sepet.konya.bel.tr'))

    const agri = await events('04', 'Kütüphaneler ve Yayımlar Genel Müdürlüğü')
    const library = agri.find(event => event.source === 'ktb-library-04')
    assert.ok(library && library.venue_name)
    assert.equal(library.time_precision, 'date')
    assert.equal(new URL(library.source_url).hostname, 'www.earsiv.gov.tr')
    console.log(`Manisa: ${manisa.length} kayıt; Konya: ücretli seans; Ağrı: saat uydurulmadan kütüphane tarihi.`)
  })

test('Halk Eğitimi ve GSB ilanları ilçe filtresiyle haritada kendi konum hassasiyetini korur',
  { skip: process.env.VERIFY_PUBLIC_PROGRAMS !== '1' }, async () => {
    const { items: cities } = await json('/cities')
    const { id: cityId } = cities.find(city => city.name === 'Manisa')
    const { items: districts } = await json('/districts?cityId=' + cityId)
    const { id: districtId } = districts.find(district => district.name === 'Yunusemre')
    const { items: courses, total } = await json('/events?' + new URLSearchParams({ cityId, districtId, q: 'Halk Eğitimi' }))
    assert.ok(total > 0)
    const course = courses.find(event => event.source.startsWith('meb-halk-egitimi-'))
    assert.ok(course)
    assert.equal(course.time_precision, 'date')
    assert.equal(course.fee_minor, null)
    assert.equal(course.source_url, 'https://e-yaygin.meb.gov.tr/pageKurslar.aspx')
    const bounds = { south: 35, north: 43, west: 25, east: 45 }
    const { items: pins } = await json('/geo?' + new URLSearchParams({ ...bounds, cityId, districtId, q: course.title }))
    const pin = pins.find(item => item.id === course.id)
    assert.ok(pin?.map_location)
    assert.equal(pin.latitude, null)
    assert.equal(pin.longitude, null)
    assert.equal(pin.map_location.precision, 'district')
    assert.equal(pin.map_location.label, 'Yunusemre')
    const { items: sports } = await json('/events?' + new URLSearchParams({ cityId, districtId, q: 'Manisa Yıldızlar (13-18 Yaş)' }))
    const match = sports.find(event => event.source === 'gsb-spor-45')
    assert.ok(match?.image_url)
    assert.equal(match.category_name, 'Spor')
    const detail = await json('/events/' + match.id)
    assert.equal(detail.source_url, match.source_url)
    assert.equal(detail.district_name, 'Yunusemre')
  })
