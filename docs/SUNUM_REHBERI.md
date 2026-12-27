# SANA UYGUN sunum rehberi

SANA UYGUN, vatandaşın şehrindeki gerçek etkinlikleri ve kursları keşfetmesini, uygunluğunu görmesini ve zaman çakışması olmayan rotalar oluşturmasını sağlar. Kurumlar ilan yönetir, yönetici kullanıcı ve kurum kapsamını, hatalı ilanları ve istatistikleri denetler. Vue ve TypeScript web arayüzü Express REST gateway üzerinden ayrı SOAP ve gRPC servislerine ve PostgreSQL’e bağlanır.

## Beş adımda gösterim

1. **Keşfet → etkinlik detayı → harita.** Bir şehir ve ilçe seçin. Etkinliğin tarihi, ücreti varsa tutarı ve kendi kaynak bağlantısı görünür. Görsel varsa etkinliğin kaynak afişi gösterilir. Haritadaki kesik kenarlı koyu yeşil pin yaklaşık konumu, düz kenarlı pin doğrulanan mekânı belirtir.
2. **Vatandaş → Sana özel → Gezi.** Giriş yapıp puan gerekçelerini ve uygunluk durumunu açın. Süre, saat ve bütçe ile plan üretin. Uygun farklı kombinasyonlar varsa en çok üç rota gösterilir. Aynı saate çakışan etkinlikler tek rotaya konmaz. Kaydetme öncesi seçilen plan tekrar doğrulanır.
3. **Kurum → yayımlama.** `kurum1@example.org` ile kurum panelinde bir demo ilanı taslak olarak oluşturup yayımlayın. Tarayıcı REST çağrısı gateway’e gider. Gateway ayrı SOAP sürecine `PublishEvent` gönderir. PostgreSQL’de `CALL sp_update_event` çalışır. Durum değişikliği ile outbox kaydı aynı işlemde yazılır.
4. **Admin → denetim.** `admin@example.org` ile maskeli kullanıcı listesini, kurum doğrulamasını ve istatistikleri gösterin. Demo hesap ve ilanlar sunum ortamındadır.
5. **Swagger → sözleşmeler → SQL.** REST’i tarayıcıda açın. WSDL ve `.proto` dosyalarını gösterin. Ardından aşağıdaki PostgreSQL komutlarını çalıştırın ve kanıt dosyalarından gerçek sorgu planlarını açın.

## “API nerede?”

| Protokol | Gösterilecek yer | Uygulamadaki örnek |
|---|---|---|
| REST JSON | [Swagger](http://localhost:5173/docs/api/) · [OpenAPI](http://localhost:5173/api/openapi.json) · [YAML](../packages/contracts/openapi.yaml) | `GET /api/v1/events?pageSize=2` ve `GET /api/v1/cities` tarayıcıdan açılır. Vue aynı REST yollarını çağırır. |
| SOAP 1.1 XML | [WSDL](../packages/contracts/institution.wsdl) · [Gerçek istek](evidence/soap-request.xml) · [Gerçek yanıt](evidence/soap-response.xml) | Compose içindeki `institution-soap:4001/soap` üzerinden ilan oluşturma, yayımlama, güncelleme ve iptal. Uygulama kodu `services/institution-soap/src`. |
| gRPC HTTP/2 ve Protobuf | [Proto sözleşmesi](../packages/contracts/recommendation.proto) · [Gerçek çağrı kanıtı](evidence/grpc-response.json) | Compose içindeki `recommendation-grpc:50051` üzerinden `GetRecommendations`, `CheckEligibility` ve `GenerateTravelPlan`. Uygulama kodu `services/recommendation-grpc/src`. |

Tarayıcı geliştirici araçlarında **Ağ → Fetch/XHR** bölümünden öneri ve yayımlama isteklerini gösterin. Ayrı süreçleri `docker compose ps` ile açın. WSDL’yi çalışan ağdan okumak için aşağıdaki komut HTTP durumunu ve XML başlığını yazdırır. gRPC yöntemleri `.proto` sözleşmesinde, gerçek ağ geçişi [Compose çalışma kanıtında](evidence/compose-runtime.txt) gösterilir.

```sh
docker compose exec -T web node -e "fetch('http://institution-soap:4001/soap?wsdl').then(async r=>{console.log(r.status);console.log((await r.text()).slice(0,180));if(!r.ok)process.exitCode=1})"
```

Dersin altı katmanını sırasıyla işletme alanı, iş prosesi, iş hizmeti, altyapı hizmetleri, bileşen gerçekleme ve operasyonel sistemler olarak gösterin. Her katmanın kod karşılığı ve çağrı diyagramı [mimari belgesinde](ARCHITECTURE.md) bulunur.

## “Veritabanında hangi isterler var?”

PostgreSQL 17’de vatandaş, kurum, etkinlik, şehir, ilçe, mekân, takvim, plan ve bildirimler ilişkisel olarak tutulur. ETKİNLİK–İLGİ ve KULLANICI–KATEGORİ gibi N:N ilişkiler köprü tablolardadır. Bölge ve mekân tutarlılığı bileşik dış anahtarlarla korunur. Normalizasyon gerekçesi [ER diyagramında](ERD.md) bulunur.

| İster | Gösterim |
|---|---|
| PK, FK, UNIQUE, NOT NULL ve CHECK | [Şema](../db/migrations/001_model.sql). Negatif denemeler `23502`, `23503`, `23505`, `23514` döndürür. |
| Yedi view | `v_active_events`, `v_event_details`, `v_popular_events`, `v_category_statistics`, `v_platform_statistics`, `v_institution_statistics`, `v_masked_users`. |
| Üç stored procedure | `sp_create_event`, `sp_update_event`, `sp_cancel_event`. Kurum SOAP servisinde gerçek `CALL` ve rollback. |
| Dört uygulama fonksiyonu | `fn_event_eligibility`, `fn_calendar_conflicts`, `fn_distance_km`, `fn_mask_email`. |
| Yetki ve gizlilik | Kurum kapsamı ve kişisel kayıtlar PostgreSQL RLS ile ayrılır. Rapor rolü `v_masked_users` üzerinden maskeli veriyi görür. Ham kullanıcı/oturum sorgusu `42501` döndürür. |
| Transaction ve performans | İlan ile outbox atomik. Arama, katalog, rapor ve takvim için `EXPLAIN ANALYZE` ile indeks öncesi/sonrası karşılaştırması. [Performans planları](evidence/performance.txt) |

```sh
docker compose exec -T db psql -U postgres -d sana -c "select version(); select count(*) as il from cities; select count(*) as ilce from districts;"
docker compose exec -T db psql -U postgres -d sana -c "select source_name,count(*) as kayit from event_source_details group by source_name order by kayit desc limit 12;"
docker compose exec -T db psql -U postgres -d sana -c "select routine_type,routine_name from information_schema.routines where routine_schema='public' and routine_name like 'sp_%' order by 2;"
docker compose run --rm -e SHOW_DEMO_CATALOG=1 migrate npm run test:sql
```

Son komutu [demo kurulumu](../BASLA.md#sunum-için-hazır-hesaplar) üzerinde çalıştırın. [Gerçek SQL çıktısı](evidence/sql.txt) testlerin sorgu sonuçlarını içerir. Testte oluşturulan rubrik ilanı transaction içinde geri alınır.

Teslim ZIP’inden kurulan PostgreSQL’de 18 migration sırasıyla uygulandı. Demo kurulumunda 42 tablo, 65 dış anahtar ve rubrikteki yedi View doğrulandı. [Temiz kurulum ve rubrik çıktısı](evidence/teslim-zip.txt)

## “Etkinlikleri nereden aldınız?”

| Kaynak | Aktarım ve kapsam |
|---|---|
| İzmir ve Bursa açık belediye verisi | Açık JSON akışları ile seans, açıklama ve yayımlanan ücretler alınır. Lisans ve kaynak bağlantısı veriyle tutulur. [İzmir](https://acikveri.bizizmir.com/tr/license) · [Bursa](https://acikyesil.bursa.bel.tr/license) |
| Belediye ve kamu takvimleri | Manisa, Adana, Eskişehir, Konya ve diğer doğrulanan kamu duyurularının tarih, yer ve kaynak bilgileri aktarılır. Bazı duyurular tarihli derleme olarak paketlenir. [Manisa](https://kultur.manisa.bel.tr/etkinlikler) · [Kütüphane etkinlikleri](https://www.earsiv.gov.tr/Etkinlikler.aspx) |
| MEB e-Yaygın | İl bazında kamuya açık Halk Eğitimi kurs sonuçları. Kurs no, tarih aralığı, kurum ve yayımlanan kontenjan taşınır. Kaynakta açıklanmayan günlük saat, ücret ve afiş alanları boş kalır. [Kurs sorgusu](https://e-yaygin.meb.gov.tr/pageKurslar.aspx) |
| Gençlik ve Spor | İl müdürlüklerinden erişilebilen Excel/PDF bültenleri ve doğrulanmış duyurular. Taranan 81 ilin hepsinde aktarılabilir yayımlanmış takvim bulunmadı. [İl müdürlükleri](https://www.gsb.gov.tr/tr/sayfa/5037-tasra-teskilati) |
| Bubilet ve diğer ilan sayfaları | Önceden doğrulanan kamuya açık seans başlığı, tarih, mekân, yayımlanan ücret ve afiş bağlantısı. Derleme arşivi günlük bir satış akışı değildir. [Örnek şehir sayfası](https://www.bubilet.com.tr/zonguldak) |
| Etkinlik.io | Yayıncı aktarım kodu hazır. Gerçek aktarım için `ETKINLIK_IO_TOKEN` gerekir. Pakette bu sağlayıcıdan canlı kayıt yer almaz. [Yayıncı ağı](https://etkinlik.io/yayinci-agi) |

Kaynak bağlantısı `event_source_details` tablosunda etkinliğe bağlıdır. Senkronizasyon `db/sync-live-events.ts` üzerinden PostgreSQL’e yazar. Tarayıcı sonuçları yerel REST’ten alır. 81 il ve 973 ilçe seçilebilir. Aktif kayıt sayısı şehre, tarihe ve kaynakların yayımladığı kapsama göre değişir. Afiş dosyaları yerine kaynak URL’leri paketlenir. Bu arşivde lisans bilgisi bulunmayan etkinliklere kısa kaynak notu eklenmiştir.

Canlı kaynak yenilemelerini ihtiyaç duyduğunuz il için ayrı çalıştırabilirsiniz. Aşağıdaki örneklerde plaka `45` Manisa’dır.

```sh
docker compose run --rm migrate npm run db:sync-events
docker compose run --rm migrate npm run db:sync-events -- --meb --city=45
docker compose run --rm migrate npm run db:sync-events -- --gsb --city=45
```

## Dış servisler ve kapsam

Open-Meteo tahmini öneri puanına bağlanır. Alidade Smooth, harita zeminini tarayıcıya sunar. OpenRouteService, duraklar arası süreyi ve gerçek yol geometrisini sağlar. ORS anahtarı ya da yerel Manisa motoru kurulmadığında plan yalnızca doğrulanabilen süreleri kullanır ve ulaşım belirsizliğini açıkça gösterir. [Rota kanıtı](evidence/ors-hosted-manisa.txt)

Planın 12 temel özelliği ve 14 ek özelliğinin sayfa ve test karşılığı [ister izlenebilirliğinde](REQUIREMENTS_TRACEABILITY.md), 21 sayfa grubunun listesi [sayfa haritasında](ui/SITEMAP.md) yer alır.
