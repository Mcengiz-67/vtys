# Sana Uygun

Teslim ZIP’iyle ilk kurulum ve canlı sunum için [BASLA.md](BASLA.md) dosyasını açın.

Kişiselleştirilmiş akıllı şehir etkinlik ve fırsat platformu. Vatandaşlar şehirlerindeki ilanları keşfeder, uygunluklarını değerlendirir, kişisel veya ortak plan yapar. Kurumlar ilan yayımlar ve kendi istatistiklerini inceler. Yönetici kurum, ilan ve bildirimleri yönetir.

## Başlatma

Node.js 24.16, npm 11.13, PostgreSQL 17.12 ve Docker Compose kullanılır. PowerShell'de ortam dosyasını hazırlayın.

~~~powershell
Copy-Item .env.example .env
~~~

`.env` içindeki yerel sırları değiştirin. Canlı rota için `ORS_API_KEY` isteğe bağlıdır. Open-Meteo için anahtar gerekmez.

~~~powershell
docker compose up -d --wait db
docker compose run --build --rm migrate
docker compose run --rm migrate npm run db:sync-events
docker compose run --rm migrate npm run db:sync-events -- --meb
docker compose run --rm migrate npm run db:sync-events -- --gsb
docker compose up --build --wait web api-gateway institution-soap recommendation-grpc notification-worker
Invoke-RestMethod http://localhost:5173/health/ready
~~~

Web arayüzü [localhost:5173](http://localhost:5173), REST dokümantasyonu [Swagger UI](http://localhost:5173/docs/api/) ve [OpenAPI JSON](http://localhost:5173/api/openapi.json) üzerinden açılır. SOAP ve gRPC portları Compose içinde kalır.

### Gerçek etkinlik kataloğu

Tüm 81 il seçilebilir. Lisanslı İzmir ve Bursa belediye akışları etkinlik, fotoğraf, tarihler ve yayımlanan giriş bilgisini sağlar. Manisa, Adana, Eskişehir ve Konya belediye programları ile ulusal kütüphane takviminden tarih, saat, mekân ve açıklanmış ücret bilgileri kaynak bağlantısıyla aktarılır. Aralık 2026 tarihli Antalya, Kayseri, Samsun ve Trabzon duyurularından doğrulanan seanslar ayrıca eklenir. Afişler kullanım lisansı açık kaynaklarda gösterilir. Seçilen ildeki kayıt yoksa katalog boş durumu gösterir. Şehir referansları [TurkiyeAPI 2025 veri setinden](https://github.com/ubeydeozdmr/turkiye-api) gelir. Merkez koordinatları için [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) kaynak gösterilir. [Manisa Kültür ve Sanat Takvimi](https://kultur.manisa.bel.tr/etkinlikler) · [Ulusal kütüphane takvimi](https://www.earsiv.gov.tr/Etkinlikler.aspx)

Kaynakları yenilemek için `docker compose run --rm migrate npm run db:sync-events` komutunu tekrar çalıştırın. Aktarım mevcut seansları günceller ve başarısız kaynağın mevcut verilerini korur. Tarihli bülten kayıtları yayımlanma süreleri dolunca katalogdan çıkar. Saat yayımlanmadığında etkinlik gün olarak gösterilir. Komut tamamlandıktan sonra `npm run test:catalog:live` ile 81 il, filtreler, gerçek detay ve demo ilan görünürlüğü sınanabilir.

Keşfet sayfasında 973 ilçe şehir başlıklarıyla listelenir. Bir şehir seçildiğinde o şehrin tüm ilçeleri görünür. İlçesi teyit edilemeyen etkinliklere şehir listesinden ulaşılabilir.

`--meb` e-Yaygın’daki 81 ilin açık Halk Eğitimi kurslarını, `--gsb` resmî il müdürlüklerindeki okunabilen spor bültenlerini ve doğrulanmış tarihli müsabakaları yeniler. Tek il için bu komutlardan birine `--city=45` gibi plaka kodu eklenebilir. [MEB kurs sorgusu](https://e-yaygin.meb.gov.tr/pageKurslar.aspx) · [GSB il müdürlükleri](https://www.gsb.gov.tr/tr/sayfa/5037-tasra-teskilati)

Harita zemini varsayılan olarak Alidade Smooth kullanır. Koyu yeşil pinlerin düz kenarı mekânı, kesik kenarı yaklaşık ilçe veya şehir konumunu gösterir. Yerel kullanımda harita için anahtar gerekmez. [Stadia Maps belgeleri](https://docs.stadiamaps.com/authentication/#local-development)

Planlayıcı, koşulları kesinleşen etkinlikleri zaman çizelgesine yerleştirir. Ücreti, saati veya başvurusu belirsiz ilanlar inceleme için gösterilir.

Etkinlik.io yayıncı başvurusu onaylandığında API anahtarını yerel `.env` dosyasındaki `ETKINLIK_IO_TOKEN` alanına ekleyin. Standart aktarım komutu bu kaynağı da günceller. Yalnızca Etkinlik.io kataloğunu yenilemek için `docker compose run --build --rm migrate npm run db:sync-events -- --etkinlik-io` çalıştırın. Docker kullanmadan `npm run db:sync-events -- --etkinlik-io` çalıştırılabilir. [Etkinlik.io yayıncı ağı](https://etkinlik.io/yayinci-agi)

Etkinlik.io, mekân ili Türkiye’deki bir ille eşleşen kayıtları kaynak bağlantısı, afişi ve açıklamasıyla gösterir. Ücretsiz işaretli kayıtların ücreti sıfırdır. Ücretli etkinliklerde API sayısal fiyat alanı sunmadığı için yalnızca açıklamada tek ve açık bir TL ücreti varsa rakam gösterilir. [Etkinlik.io etkinlik alanları](https://github.com/etkinlik/dart-sdk/blob/master/doc/Event.md)

Doğrulanan Bubilet seanslarını yeniden yüklemek için `docker compose run --build --rm migrate npm run db:sync-events -- --bubilet` çalıştırın. Bubilet’te ilan bulunmayan Bilecik, Bitlis, Çankırı ve Kırıkkale için doğrulanan diğer duyuruları `docker compose run --build --rm migrate npm run db:sync-events -- --reviewed` ile yükleyin. Bu komutlar kaynak sayfalarından doğrulanmış tarihli kayıtları kullanır. Afişler kaynak adreslerinden yüklenir.

Demo oturumları geliştirici senaryosudur. İzole bir test projesinde `SHOW_DEMO_CATALOG=1` etkinleştirin, en az 12 karakterli `DEMO_PASSWORD` girin ve `docker compose run --build --rm seed` çalıştırın. İlk seed öncesi `DEMO_ANCHOR_DATE` ile örnek ilan tarihini belirleyin. [Demo rehberi](docs/DEMO.md)

### Docker’da yerel Manisa rotası

Demo kurulumu çalışırken aşağıdaki komut ORS 10.2.0’ı Compose ağına ekler ve öneri servisini ona bağlar. Manisa merkezde yürüyüş ve sürüş rotası hesaplanır. Yerel motor için API anahtarı gerekmez. [ORS Docker belgeleri](https://giscience.github.io/openrouteservice/run-instance/running-with-docker)

~~~powershell
docker compose -f compose.yaml -f compose.ors.yaml up -d --wait recommendation-grpc
~~~

Teslim paketindeki Manisa OpenStreetMap kesiti `config/data/manisa-roads.osm` altındadır. Farklı bir `.osm` veya `.osm.pbf` dosyasını `SANA_ORS_OSM_FILE` ile belirtebilirsiniz. ORS grafikleri `ors-graphs` biriminde tutulur. Harita verisi [OpenStreetMap katkıcılarına](https://www.openstreetmap.org/copyright) aittir.

Yerel PostgreSQL ile Compose olmadan çalışırken `.env` içindeki rol bağlantılarının tamamını aynı PostgreSQL 17 veritabanına yöneltin. Migration çalıştıran hesap, roller ve pg_trgm uzantısını kurabilecek yetkiye sahip olmalıdır. Compose çalıştırılırken loopback veritabanı URL'leri iç ağdaki `db:5432` adresine yönlendirilir.

~~~powershell
npm ci
npm run db:migrate
npm run db:sync-events
npm run dev
~~~

## Doğrulama

REST, SOAP, gRPC ve tarayıcı testleri yerel süreçler açıkken çalıştırılır. SQL ve performans testleri proje test veritabanına bağlanır. Entegrasyon ve tarayıcı testleri test ilanları ile kişisel demo kayıtları oluşturur.

~~~powershell
npm run lint
npm run typecheck
npm run build
npm run test:unit
npm run test:compose
npm run test:sql
npm run test:smoke
npm run test:integration
npm run db:performance
npx playwright install chromium
npm run test:e2e
~~~

Kurulu Microsoft Edge kullanmak için PowerShell'de `$env:PLAYWRIGHT_EDGE='1'` verin ve `npm run test:e2e` çalıştırın. Yalnız çevrimdışı tekrarlar için `SKIP_LIVE_WEATHER=1` canlı hava testini beklemede bırakır.

`npm run test:compose` çözümlenen Compose yapılandırmasını denetler. Bağımsız Compose CLI kullanan doğrulama ortamlarında `COMPOSE_CLI` değişkenine çalıştırılabilir dosyanın yolunu verin. Docker Engine hazırken `npm run test:compose:runtime` geçici bir Compose projesinde PostgreSQL, migration, demo seed, servis sağlığı ve gerçek REST, SOAP ve gRPC akışlarını sınar. Test kendi konteynerlerini ve veritabanı volume’unu temizler.

`npm run test:ors:live` gerçek ORS üzerinden matris süresi, metre ve GeoJSON çizgisini doğrular. Varsayılan barındırılan adres `https://api.heigit.org/openrouteservice` ve bu adres için `.env` içinde `ORS_API_KEY` gerekir. Eski barındırılan adresi içeren mevcut ortam dosyaları otomatik olarak yeni adrese yönlendirilir. Kendi ORS sunucunuzu kullanmak için `ORS_BASE_URL` değerine sunucunun temel adresini, örneğin `http://127.0.0.1:47883/ors`, verin. Anahtar alanı kendi sunucunuzun erişim ayarına göre boş bırakılabilir. [HeiGIT geçiş duyurusu](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912)

Test varsayılan olarak Heidelberg koordinatlarını kullanır. Manisa’da yürüyüş ve sürüş için `ORS_TEST_DATASET=manisa`, uygulama akışını da doğrulamak için `ORS_TEST_APP_BASE=http://127.0.0.1:4000` verin. Bu doğrulama, gRPC servisi test edilen sağlayıcıya bağlanırken ve demo seed uygulanmışken yapılır. Yerel motor için PostgreSQL erişimiyle birlikte `ORS_TEST_SELF_HOSTED=1` ayarlayın. [Canlı HeiGIT kanıtı](docs/evidence/ors-hosted-manisa.txt) · [Yerel motor kanıtı](docs/evidence/ors-self-hosted-manisa.txt)

## Dağıtım

`npm run build -w @sana/web` bağımsız web paketini `apps/web/dist` altında oluşturur. Statik sunucuda Vue yollarını `index.html` dosyasına düşürün. Aynı origin'deki `/api`, `/health` ve `/docs/api` yollarını Express gateway'e yönlendirin. HTTPS kullanın, gateway'de `NODE_ENV=production` ve `WEB_ORIGIN` ayarını gerçek origin'e getirin. SOAP, gRPC ve PostgreSQL'i uygulama iç ağına bağlayın. Harita döşeme URL'si ve atıf, frontend ortam ayarlarından değiştirilebilir.

- [Proje planı](SANA_UYGUN_Proje_Plani.md)
- [Aşama ve kanıt durumu](docs/PROGRESS.md)
- [İster izlenebilirliği](docs/REQUIREMENTS_TRACEABILITY.md)
- [Mimari](docs/ARCHITECTURE.md)
- [ER diyagramı](docs/ERD.md)
- [API sözleşmeleri](packages/contracts/)
- [Performans ölçümleri](docs/PERFORMANCE.md)
