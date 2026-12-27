import { describe, expect, it, vi } from 'vitest'
import { loadEtkinlikIo } from '../../db/etkinlik-io-events.ts'

const cities = [{ code: '45', name: 'Manisa' }, { code: '03', name: 'Afyonkarahisar' }, { code: '35', name: 'İzmir' }]
const event = {
  id: 1, name: 'Örnek etkinlik', url: 'https://etkinlik.io/etkinlik/ornek?publisher_code=fixture',
  content: '<p>Açıklama &amp; ayrıntı</p><p>Bilet ücreti: 125,50 TL</p><script>örnek</script>',
  start_r001: '2099-04-12T09:00:00Z', end_r001: null, end: '2099-04-12T11:00:00Z', is_free: false,
  poster_url: 'https://etkinlik.io/ornek.jpg', category: { name: 'Müzik' }, venue_type: 'VENUE',
  venue_data: { name: 'Örnek salon', city: { name: 'MANİSA' }, district: { name: 'Şehzadeler' },
    lat: '38.6', lng: '27.4', address: 'Salon adresi' },
}

function response(items: object[], total = items.length) {
  return Response.json({ items, meta: { total_count: total } })
}

describe('Etkinlik.io yayıncı kataloğu', () => {
  it('sayfaları tamamlar ve mekân iline göre açıklama, ücret, afiş ve kaynak adresini eşler', async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response([event], 6))
      .mockResolvedValueOnce(response([
        { ...event, id: 2, is_free: true, venue_type: 'MANUAL', venue_data: { city_name: 'Afyon', district_name: 'Sandıklı' } },
        { ...event, id: 3, content: '<p>Genel bilgi</p>', poster_url: 'http://example.invalid/cover.png',
          venue_data: { city: { name: 'İZMİR' }, lat: '38.4', lng: '' } },
        { ...event, id: 4, venue_type: 'ONLINE', venue_data: null },
        { ...event, id: 5, venue_data: { city: { name: 'KKTC' } } },
        { ...event, id: 6, start_r001: '2000-01-01T10:00:00Z' },
      ], 6))

    const result = await loadEtkinlikIo(cities, 'test-token', request)
    const urls = request.mock.calls.map(([url]) => new URL(String(url)))
    expect(urls.map(url => url.searchParams.get('skip'))).toEqual(['0', '1'])
    expect(urls.every(url => url.origin === 'https://etkinlik.io' && !url.href.includes('test-token'))).toBe(true)
    expect(request.mock.calls[0][1]).toMatchObject({
      headers: { 'X-Etkinlik-Token': 'test-token' }, redirect: 'error',
    })
    expect(result.listings).toBe(6)
    expect(result.unmatchedLocations).toBe(1)
    expect(result.byCity.get('45')).toEqual([expect.objectContaining({
      external_id: '1', starts_at: '2099-04-12T09:00:00.000Z', ends_at: null, time_precision: 'start', fee: 125.5,
      image_url: event.poster_url, source_url: event.url, description: 'Açıklama & ayrıntı\nBilet ücreti: 125,50 TL',
      venue_name: 'Örnek salon', venue_address: 'Salon adresi', district_name: 'Şehzadeler', latitude: 38.6, longitude: 27.4,
    })])
    expect(result.byCity.get('03')?.[0]).toMatchObject({ external_id: '2', fee: 0, admission: 'Ücretsiz', district_name: 'Sandıklı' })
    expect(result.byCity.get('35')?.[0]).toMatchObject({ external_id: '3', fee: null, image_url: null, latitude: null })
  })

  it('anahtar boşken istek yapmaz ve yetkisiz API yanıtını hata olarak döndürür', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 }))
    await expect(loadEtkinlikIo(cities, ' ', request)).rejects.toThrow('ETKINLIK_IO_TOKEN')
    expect(request).not.toHaveBeenCalled()
    await expect(loadEtkinlikIo(cities, 'test-token', request)).rejects.toThrow('HTTP 401')
  })

  it('eksik veya yinelenen sayfayı geçerli katalog olarak döndürmez', async () => {
    const missing = vi.fn<typeof fetch>().mockResolvedValueOnce(response([event], 2))
      .mockResolvedValueOnce(response([], 2))
    const duplicate = vi.fn<typeof fetch>().mockResolvedValueOnce(response([event], 2))
      .mockResolvedValueOnce(response([event], 2))
    await expect(loadEtkinlikIo(cities, 'test-token', missing)).rejects.toThrow('sayfalama sırasında değişti')
    await expect(loadEtkinlikIo(cities, 'test-token', duplicate)).rejects.toThrow('tekrarlandı')
  })
})
