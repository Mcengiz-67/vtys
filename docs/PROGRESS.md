# İlerleme

Doğrulama ortamı Node.js 24.16.0, npm 11.13.0, PostgreSQL 17.12, Microsoft Edge ve Docker Desktop Linux Engine 29.10.1. Uygulama servisleri Windows üzerinde ayrı süreçlerde ve Docker Compose ağı içinde çalıştırıldı. Tüm ilanlar ve kurumlar kurgusal demo verisiyle sınandı.

| Aşama | Durum | Çıktı ve kabul kanıtı |
|---:|---|---|
| 0 | Done | Ekli planın 927 satırı okundu ve kopya SHA-256 ile doğrulandı. 26 ürün işlevi, 21 sayfa grubu ve 10 PostgreSQL ölçütü eşlendi. Mimari, ERD, protokol sözleşmesi taslakları, tasarım sistemi, iki boyutlu wireframe ve kullanıcı akışları yazıldı. |
| 1 | Done | TypeScript, npm workspaces, Compose topolojisi, bağımsız servisler ve sağlık kontrolleri kuruldu. Yerel süreçler ve Swagger erişimi doğrulandı. Compose v5.8.1 ile sekiz servis, üç sağlık kontrolü ve web ortam ayarları doğrulandı. Docker Engine üzerinde sıfırdan başlatma ve web üzerinden `/health/ready` geçti. [Yapılandırma](evidence/compose.txt) · [Çalışma testi](evidence/compose-runtime.txt) |
| 2 | Done | Boş `sana_verify` veritabanında migration ve art arda iki seed çalıştırıldı. İki çalıştırmada da 4 şehir, 10 kategori, 8 kurum, 60 ilan ve 20 ziyaret noktası elde edildi. `npm run test:sql` 5/5. [SQL kanıtı](evidence/sql.txt) |
| 3 | Done | Auth, profil, anket, arama ve katalog. Entegrasyonda kayıt, token dönüşü ve tekrar kullanım reddi, kişisel kayıt izolasyonu, Türkçe arama ve sayfalama doğrulandı. [Ağ testleri](evidence/integration.txt) |
| 4 | Done | SOAP üzerinden ilan yaşam döngüsü, admin moderasyonu ve rozet. Gerçek XML, üç SQL CALL, kurum sınırı ve eski sürüm 409 doğrulandı. [XML isteği](evidence/soap-request.xml) · [XML yanıtı](evidence/soap-response.xml) |
| 5 | Done | Kişisel öneri, alternatif, hedef, üç uygunluk durumu. İki profil farklı sıra üretti. [gRPC çağrı sonucu](evidence/grpc-response.json) |
| 6 | Done | Favori, takvim, kontrol listesi, takip, geçmiş, hatalı ilan raporu, resmi bağlantı ve outbox. Bildirim tekilliği, ilişkilendirilmiş tıklama ve belge sahipliği gerçek ağ testlerinde doğrulandı. [Ağ testleri](evidence/integration.txt) |
| 7 | Done | Harita filtreleri, pin/liste ve yaklaşık mesafe çalışıyor. Canlı Open-Meteo sonucu öneri puanına yansıdı. Yerel ORS 10.2.0 ve barındırılan HeiGIT API ile Manisa için yürüyüş ve sürüş süreleri, mesafe ve GeoJSON doğrulandı. [Yerel rota](evidence/ors-self-hosted-manisa.txt) · [Canlı HeiGIT](evidence/ors-hosted-manisa.txt) |
| 8 | Done | Süreli tek kullanımlık davet, açık onay, ayrılma, gizli grup girdileri ve ortak öneri. [Ağ testleri](evidence/integration.txt) |
| 9 | Done | Bütçe, takvim, plan kaydetme ve sürümlü düzenleme akışları doğrulandı. REST → gRPC → ORS zinciri Manisa’da beş duraklı gezi, 613 rota noktası ve bitişik saatli iki etkinlik için ulaşım çakışması üretti. Yerel ve barındırılan sağlayıcı sonuçları Docker ve Edge üzerinde doğrulandı. [Yerel Compose](evidence/ors-compose-manisa.txt) · [Canlı HeiGIT](evidence/ors-hosted-manisa.txt) |
| 10 | Done | 21 sayfa grubu, 360–1440 px, klavye odağı, mobil/masaüstü akışları ve API korunarak yalnız CSS ile şehir seçicinin taşınması Edge üzerinde doğrulandı. 5/5. [Tarayıcı kanıtı](evidence/e2e.txt) |
| 11 | Done | Performans, rol, sorgu ve protokol çıktıları kaydedildi. YZM 3219 Hafta 4 ders notunun 24–30. sayfalarındaki altı resmi katman [eşlendi](ARCHITECTURE.md). Docker çalışma testinde dokuz migration, demo seed, sağlık, katalog REST, kurum SOAP ve kişisel öneri gRPC geçti. Barındırılan HeiGIT matris, GeoJSON, Manisa gezi ve takvim akışları doğrulandı. [Konteyner kanıtı](evidence/compose-runtime.txt) · [Canlı rota kanıtı](evidence/ors-hosted-manisa.txt) |

## Doğrulama komutları

`npm run lint`, `npm run typecheck` ve `npm run build` geçti. 15 birim, 5 PostgreSQL, 11 entegrasyon, 5 Edge E2E, 1 Compose yapılandırma, 1 Compose çalışma ve 1 sağlık testi geçti. Gerçek ORS dış servis paketi yerel ve barındırılan sağlayıcı için ayrı ayrı 2/2 geçti. Yerel HTTP örneğini kullanan iki rota senaryosu 11 entegrasyon testinin içindedir. SQL, sağlık ve ağ sonuçları [kanıt klasöründe](evidence/) yer alır. `npm run db:performance` için [dört sorgu planı](evidence/performance.txt) kaydedildi. `npm audit` güncellenen kilit dosyasıyla 0 bulgu döndürdü.

Standart `sana-uygun` demo projesi README sırasıyla başlatıldı. `http://localhost:5173/` 200, `/health/ready` `ready` ve `/api/v1/events?pageSize=2` iki kayıt döndürdü. `compose.ors.yaml` ile yedinci çalışma servisi olarak yerel ORS 10.2.0 eklendi. Docker ağında iki rota testi, Edge’de beş duraklı rota çizgisi ve ulaşım sürelerinin görünümü geçti. Açık tek dış port `127.0.0.1:5173`. [Çalışma kanıtı](evidence/compose-runtime.txt) · [Docker rotası](evidence/ors-compose-manisa.txt)

Barındırılan ORS için yeni HeiGIT adresi varsayılan yapıldı. Yedi birim testi güncel istek yolunu, eski ayarın uyumunu ve anahtarsız veya geçersiz ayarda ağ isteği yapılmadığını doğruladı. İzole Compose projesinde anahtarsız gezi akışı geçti. Yerel demoda gerçek rotayı ve harita çizgisini güncel kodla tekrar doğruladık. [Tekrar doğrulama çıktısı](evidence/ors-hosted-migration.txt)

## Teslim durumu

Plan kapsamındaki 12 geliştirme aşamasının tamamı kabul kanıtıyla kapatıldı. Açık Docker demosu gerçek HeiGIT uç noktasını kullanıyor. Edge’de süreler ve 613 noktalı rota çizgisi görüldü. PostgreSQL önbelleğinde barındırılan sağlayıcıya ait iki matris ve bir geometri yanıtı doğrulandı. [Canlı teslim kanıtı](evidence/ors-hosted-manisa.txt)

Mevcut tema ve yerleşim Vue bileşenleri ve CSS token'ları üzerinden değiştirilebilir.

## Gerçek etkinlik kataloğu genişletmesi

- **İl seçimi ve yayındaki katalog tamamlandı.** 81 ilin plaka kodu, adı ve merkez koordinatı eklendi. Standart katalog gerçek ilanları gösterir. Geliştirme kayıtları izole test kipinde `SHOW_DEMO_CATALOG=1` ile kullanılabilir. Bir önceki demo ilanına anonim detay isteği 404 döndü.
- **İzmir ve Bursa gerçek kaynakları çalışıyor.** İki aktarım sonunda PostgreSQL’de 54 tekil, fotoğraflı gerçek seans doğrulandı. İzmir 49, Bursa 5 seans döndürdü. Kaynak 38 seansı ücretsiz olarak bildirdi. Kalan 16 seans için ücret alanı boş. Şehir değişimi, detay fotoğrafı, açıklama, ücret ve kaynak bağlantıları Edge’de mobil boyutta doğrulandı. Canlı katalog 1/1, PostgreSQL 5/5 ve izole Compose 1/1 geçti. [Genişletme kanıtı](evidence/live-catalog.txt)
- İlk aktarım iki ildeki açık belediye verileriyle yapıldı. Mevcut belediye akışları `docker compose run --rm migrate npm run db:sync-events` ile yenilenir. [İzmir lisansı](https://acikveri.bizizmir.com/tr/license) · [Bursa lisansı](https://acikyesil.bursa.bel.tr/license)

## Manisa ve diğer kamu takvimleri

- Manisa resmî takviminden Soma, Kırkağaç, Akhisar ve Salihli için dört gösterim aktarıldı. Adana, Eskişehir ve Konya belediye takvimleri ve Bakanlığın 17 ildeki güncel kütüphane kayıtları da aktarıma eklendi. Antalya, Kayseri, Samsun ve Trabzon’un doğrulanan tarihli programları siteye alındı. [Manisa takvimi](https://kultur.manisa.bel.tr/etkinlikler) · [Ulusal kütüphane takvimi](https://www.earsiv.gov.tr/Etkinlikler.aspx)
- PostgreSQL’de 14 Aralık 2026 itibarıyla 26 ilde 193 etkinlik ve seans kaydı doğrulandı. 63 kayıt açık lisanslı kaynaklardan görsel, 66 kayıt ücretsiz giriş ve 3 kayıt pozitif ücret bilgisi içeriyor. API 2/2, SQL rubriği 5/5, gRPC takvim regresyonu 2/2 ve mobil Edge doğrulaması geçti. [İl dökümü ve test çıktısı](evidence/public-calendar-expansion.txt)
- Diğer 55 il bu aktarımda boş. Bakanlık sayfasının yayımladığı güncel liste kullanıldı ve il/tarih arama formu HTTP 500 döndürdü. Fotoğraflar açık lisanslı akışlardan gelir. Kamu takvimleri kaynak bağlantısıyla başlık, tarih, saat, mekân ve varsa giriş ücretini gösterir. Tarihli duyurulardan doğrulanmış kayıtlar tarihlerinden sonra yayından düşer.

## Etkinlik.io yayıncı aktarımı

- V2 yayıncı API’si, sayfaları tamamladıktan sonra etkinlikleri mekân iline göre PostgreSQL’e aktarır. Açıklama, afiş, kaynak bağlantısı ve varsa belirtilen TL ücreti mevcut detay sayfasında görünür. `is_free` ücretsiz girişi doğrular. API şemasında sayısal fiyat alanı bulunmuyor. [API rehberi](https://etkinlik.io/api-bilgi) · [Etkinlik alanları](https://github.com/etkinlik/dart-sdk/blob/master/doc/Event.md)
- **Canlı aktarım bekliyor.** Anahtarsız gerçek istek HTTP 401 döndürdü. Yerel `.env` dosyasında `ETKINLIK_IO_TOKEN` eksik. Etkinlik.io’dan gerçek kayıt eklenmedi.
- Birim paketi 18/18 geçti. İzole PostgreSQL 17.12 üzerinde API örnek yanıtlarıyla il eşlemesi, açıklama, afiş, ücret, tekrar çalıştırmada tekillik, eksik sayfada önceki durumun korunması, il düzeltmesinde kayıt kimliğinin korunması ve kaldırılan etkinliğin arşivlenmesi doğrulandı. Örnek kayıtlar yerel canlı kataloğa yazılmadı.
- Canlı yerel katalog 2/2, Docker içi sağlık 1/1 ve Compose yapılandırması 1/1 geçti. Konya denetimi tarihi geçmiş tek bir başlık yerine güncel ve ücreti yayımlanmış belediye seansını kullanıyor. Compose anahtarının yalnız aktarım servisinde bulunduğu doğrulandı. Yerel veritabanında Etkinlik.io kaynaklı kayıt sayısı sıfır.

## Bubilet Manisa seansları

- Doğrudan HTTP isteği 403 döndürdü. Herkese açık şehir ve etkinlik sayfalarından elle karşılaştırılan 26 Manisa seansı yerel PostgreSQL kataloğuna aktarıldı. Kaynakta gösterilen başlangıç ve kampanyalı fiyatlar işaretlendi. Tarihleri çelişen iki ilan aktarılmadı. Afişler ve tanıtım metinleri kaydedilmedi. [Manisa listesi](https://www.bubilet.com.tr/manisa)
- Aktarım `docker compose run --build --rm migrate npm run db:sync-events -- --bubilet` komutuyla aynı doğrulanmış seansları yükler. Liste otomatik güncellenmez ve seanslar tarihlerine göre katalogdan çıkar.
- Yerel REST liste ve detay çağrılarında 26 kayıt doğrulandı. Soma’daki Etekler ve Pantolonlar Oyunu iki ayrı gösterim olarak 1.500 TL ve 1.200 TL döndü. Katalog testleri 2/2, birim testleri 18/18, lint ve tip denetimi geçti. [Soma gösterimleri](https://www.bubilet.com.tr/manisa/etkinlik/etekler-ve-pantolonlar-oyunu)

## 81 ilde özgün etkinlik afişleri

- PostgreSQL ve yerel REST üzerinden 81 ilde 285 etkinlik seansı ve 285 kaynak afişi doğrulandı. Manisa’daki 26 seans dâhil 77 ildeki 281 seans Bubilet’ten geldi. Bilecik, Bitlis, Çankırı ve Kırıkkale için Bubilet sayfaları sonuç vermedi ve dört kaynak duyurusundan birer özgün afişli etkinlik eklendi. [Bilecik](https://bilecik.edu.tr/main/Icerik/tub-tak-bilim-soylesisi_b68) · [Bitlis](https://biletinial.com/tr-tr/tiyatro/palto-the-overcoat) · [Çankırı](https://karatekin.edu.tr/radyo-muzesi-gezisi--9936-etkinligi-icerigi.karatekin) · [Kırıkkale](https://kku.edu.tr/Anasayfa/Etkinlik/Index/10160)
- Afişler etkinlik kartı ve detayında kendi kaynak adresinden yüklenir. Örnek il bazında doğrulanan tarihli katalog, Bubilet’in tüm seanslarını kapsamaz ve otomatik güncellenmez. `--bubilet` ile Bubilet seansları, `--reviewed` ile diğer doğrulanmış tarihli programlar yeniden yüklenir.
- 129 ayrı Bubilet görsel adresinin tamamı standart GET isteğine görsel yanıtı döndürdü. Manisa ve Adana’da kart ile detay aynı özgün afişi yükledi. Ek dört ilin afişi Edge mobil detayda açıldı. Katalog testleri 2/2, birim testleri 18/18, lint, tip denetimi ve web derlemesi geçti.

## Bubilet kapsamının genişletilmesi

- Önceki ülke taramasında il başına en çok üç etkinlik detay sayfası seçilmişti. Bu sınır kaldırıldı. Herkese açık şehir listelerinin devamı ile erişilebilen İstanbul, Ankara, İzmir, Antalya, Bursa ve Eskişehir konser ve tiyatro sayfaları tarandı. Tarih, saat ve mekânı doğrulanan 934 yeni seans 60 ilde kataloğa eklendi. Bu seansların 409 ayrı özgün afiş adresi erişilebilir çıktı. [Bubilet İstanbul](https://www.bubilet.com.tr/istanbul)
- PostgreSQL’de 77 ilde 1.215 Bubilet seansı ve diğer dört ilde 4 ek kaynak seansı doğrulandı. Genişletilen 1.219 seansın tamamı kaynak afişi içeriyor. İstanbul 85, Ankara 52, İzmir 56 ve Manisa 26 Bubilet seansı sunuyor. Şehir sayfası ve site haritası, doğrudan istekte ve normal tarayıcı oturumunda HTTP 403 döndürdü. Bu nedenle kayıtlar erişilebilen ve doğrulanan duyurularla sınırlı. [Bubilet site haritası](https://www.bubilet.com.tr/sitemap.xml)

## İlçe filtresi ve etkinlik konumları

- Türkiye’nin 81 iline ait 973 ilçe adı PostgreSQL’e eklendi. Mevcut ilçe kimlikleri korundu. İstanbul’un 39 ilçesi seçilebiliyor ve yerel katalogda 14 ilçeye dağılmış 87 gerçek seans doğrulandı. Beyoğlu 24, Sarıyer 13, Bakırköy 12 ve Kadıköy 8 seans içeriyordu. [TurkiyeAPI ilçe verisi](https://api.turkiyeapi.dev/v2/datasets/2025/districts.json)
- Aktarım yayımlanmış ilçe bilgisini, doğrulanmış mekân adresini veya adres alanında açıkça belirtilen tek ilçeyi kullanır. Belirsiz konumlarda ilçe boş kalır. İstanbul ve Kocaeli’ndeki beş seansın bozuk mekân alanı kalıcı etkinlik kimlikleri korunarak düzeltildi. [Turkcell Basketbol Gelişim Merkezi](https://www.bubilet.com.tr/istanbul/etkinlik/anadolu-efes-sk) · [Çayırova Belediyesi Spor Kompleksi](https://www.bubilet.com.tr/kocaeli/etkinlik/halkbank-kadinlar-turkiye-kupasi-2026-2027/seans/326701)
- REST katalog testleri 3/3 ve birim testleri 18/18 geçti. Temiz PostgreSQL 17.12 kurulumu 14 migration sonrası 60 örnek etkinliği yükledi ve rubrik testleri 5/5 geçti. Edge mobilde 39 seçenek, Kadıköy sonuçları ve Adalar için boş sonuç mesajı doğrulandı.

## Ülke genelinde ilçe seçimi

- Keşfet’te şehir seçmeden 81 şehir başlığı altında 973 ilçe seçilebilir. Şehir seçildiğinde etkinlik sayısından bağımsız olarak o ilin bütün ilçeleri görünür. Harita ilçe filtresini devralır ve şehir değiştiğinde önceki ilçeyi temizler.
- 292 ek mekânın ilçesi yayımlanan konum ve adres bilgileriyle doğrulandı. Mekân koordinatları şehir ve ilçe sınırlarıyla karşılaştırıldı. Çelişkili noktalar için doğrulanmış adres kullanıldı veya ilçe boş bırakıldı. PostgreSQL ve yerel REST üzerinden 81 ildeki 1.372 etkinliğin 1.226’sı ilçesiyle doğrulandı. Kalan 146 etkinlik ilçe seçilmeden şehir listelerinde görünür. [geoBoundaries Türkiye ilçe sınırları](https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM2/) · [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) · [Burdur Kültür Merkezi](https://burdur.ktb.gov.tr/TR-70224/iletisim.html) · [Çorum Devlet Tiyatrosu](https://okuldisiogrenme.eba.gov.tr/mekan-detay/corum-devlet-tiyatrosu-1890)
- Edge mobilde 81 ilin ilçe listesi tek tek doğrulandı. Etkinlik bulunmayan ilçe seçilebildi ve harita geçişinde ilçe filtresi sınandı. REST katalog 3/3 ve birim testleri 18/18 geçti. Lint, tip denetimi ve web derlemesi başarılı oldu.

## Kamu etkinliklerinin özgün afişleri

- 19 Aralık 2026 kontrolünde 68 seansa 34 farklı kaynak afişi bağlandı. Adana 22, Eskişehir 17, Konya 14, Antalya 7, Manisa 4 ve Samsun 4 seans içeriyor. Manisa’nın dört ilçe gösteriminin dördünde de duyuruya özel görsel var. Bir yapımın resmi afişi, kurum aynı afişi yayımlıyorsa o yapıma ait birden fazla seansta kullanılıyor. [Manisa takvimi](https://kultur.manisa.bel.tr/etkinlikler) · [Adana programı](https://sehirtiyatrosu.adana.bel.tr/etkinlikler) · [Eskişehir takvimi](https://tiyatro.eskisehir.bel.tr/oyuntakvimi.php) · [Konya takvimi](https://www.konya.bel.tr/etkinlik) · [Antalya Şehir Tiyatroları](https://www.ast.gov.tr/oyunlar) · [Sanat Cepte](https://sanatcepte.gov.tr/etkinlik/etkinlik-detay/carmina-burana-antalya-dob) · [Samsun duyurusu](https://samsun.bel.tr/guncel/etkinlikler/saliha-erdim-ile-gonulden-gonule-aralik-ayi)
- Açık takvim eşitlemesi Manisa ve Adana’nın kart afişlerini, Eskişehir’in aynı oyun adına ait repertuvar afişini ve Konya’nın ayrıntı kaydındaki `posterUrl` alanını alıyor. Antalya ve Samsun’un tarihli kayıtlarında afişler `--reviewed` eşitlemesiyle yeniden yükleniyor. İzmir’in açık veri isteği eşitleme sırasında hata verdi ve mevcut afişli kayıtlar PostgreSQL ve REST’te erişilebilir kaldı.
- 75 seans için özgün afiş doğrulanamadı. Bakanlığın 62 kütüphane duyuru bağlantısı tek tek HTTP 500 döndürdü. Trabzon’daki 11 seans için belediye galerisi tarayıcıda açılamadı ve başka duyurularda gösterime ait erişilebilir afiş doğrulanamadı. Antalya’da Cam Piramit Yılbaşı Festivali ve 21 Aralık Müze Konseri için ayrı afiş doğrulanamadı. Müze konseri ilanındaki görsel aylık programın tamamını gösteriyor. [Kütüphane takvimi](https://www.earsiv.gov.tr/Etkinlikler.aspx#grid-basic) · [Trabzon Aralık duyurusu](https://www.trabzon.bel.tr/Web/Icerik/buyuksehir-den-yilin-son-ayinda-kultur-sanat-soleni) · [Antalya Aralık bülteni](https://mcmsmedia.antalya.bel.tr/MediaFolder/6770156cf267483097290291/2765ae2a-d3cf-4fb2-943c-f0ccae881065.pdf#page=2) · [Müze Konseri ilanı](https://www.aqtivite.com.tr/antalya/events/muze-konseri-2)
- REST tüm 68 seans için beklenen afiş bağlantısını döndürdü. 34 görselin tamamı Edge’de açıldı. Altı kaynağın her birinden bir örnekte hem mobil hem masaüstü liste ve detay aynı afişi gösterdi. Canlı katalog testleri 3/3, birim testleri 18/18, lint ve tip denetimi geçti.

## Halk Eğitimi ve Gençlik ve Spor takvimleri

- 19 Aralık 2026 eşitlemesinde e-Yaygın’ın tüm il sonuç sayfaları tarandı. Gerçek PostgreSQL kataloğunda 81 il ve 869 ilçeye yayılan 13.203 Halk Eğitimi kursu doğrulandı. Kaynakta ili olmayan ülke geneli uzaktan kurslar seçilen ile yazılmadı. Kurs no, kurum, eğitim biçimi, yer, tarih aralığı, yayımlanan ders saati ve kontenjan ayrıntıları saklanıyor. Kaynakta açıklanmayan ücret, günlük saat ve afiş alanları boş kalıyor. [MEB e-Yaygın](https://e-yaygin.meb.gov.tr/pageKurslar.aspx)
- GSB taşra dizinindeki 81 il müdürlüğü tarandı. Yerel katalogda Antalya, Edirne, Erzurum, Gaziantep, Giresun, Hatay, İzmir, Kocaeli ve Manisa için 24 ilçeye bağlı kayıtlarla birlikte 1.141 doğrulanmış spor ilanı var. Açık XLSX bültenleri yeniden eşitleniyor. Antalya, Giresun, Hatay ve İzmir’in doğrulanan PDF programları ve Manisa Gençlik Merkezi’nin duyurulan satranç müsabakaları ayrıca işlendi. Manisa’nın beş satranç turnuvası kendi kaynak afişini taşıyor. Kalan 72 il için yapılan taramada aktarılabilir güncel GSB kaydı doğrulanamadı. [GSB dizini](https://www.gsb.gov.tr/tr/sayfa/5037-tasra-teskilati) · [İzmir spor bülteni](https://izmir.gsb.gov.tr/Duyuru/306270/51-haftalik-spor-bulteni-17-25-aralik-2026.aspx) · [Manisa satranç duyuruları](https://manisa.tsf.org.tr/turnuva-haberleri)
- Yerel güncelleme komutları `docker compose run --build --rm migrate npm run db:sync-events -- --meb` ve `docker compose run --build --rm migrate npm run db:sync-events -- --gsb`. İl bazında doğrulama için `--city=45` kullanıldı. Canlı REST katalog testleri 4/4 geçti.

## Harita ve gerçek etkinlik planı

- `/geo` doğrulanmış mekân koordinatının yanında `map_location` alanıyla yaklaşık ilçe veya il noktasını döndürüyor. 965 ilçenin sınır içi gösterim noktası eklendi. Keşfet’teki filtreler ve ilçe seçimi korunuyor, ortak noktadaki ilanlar bir işaretten açılıyor. Türkiye görünümü 15.751 ilan döndürdü ve ilk 100 öğede 81 ilin her birinden sonuç vardı. Manisa’da yaklaşık bir kurs işareti ve Ulupark’ın mekân işareti, mobil ve masaüstü Edge’de etkinlik detayına kadar doğrulandı. [geoBoundaries](https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM2/) · [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright)
- Kaynaktaki açık ve biletsiz giriş bilgisi olan İzmir ilanlarının koşulları eşitlemede doğru işaretleniyor. Manisa Yeni Yıl Panayırı’nın yayımlanan altı ücretsiz günü ve Ulupark konumu yerel kataloğa eklendi. Planlayıcı tam saat, bütçe, başvuru ve uygunluk koşullarını uygularken doğrulanmayı bekleyen ilanları ve yakın gün seçeneklerini ekranda gösteriyor. [Manisa programı](https://www.manisameydangazetesi.com.tr/manisada-aralik-ayi-kultur-ve-sanat-etkinlikleri-belli-oldu/110105)
- Edge masaüstü ve mobilde Manisa için boş gün seçildiğinde 6 incelenecek ilan ve 8 yakın tarih önerisi gösterildi. 25 Aralık önerisinden gerçek bir günlük plan üretildi. 25–31 Aralık haftasında altı duraklı 0 TL plan üretildi, yeniden doğrulandı, kaydedildi ve PostgreSQL’den tekrar okundu. İzole Compose kurulumu REST, gerçek SOAP ve gerçek gRPC doğrulamasından geçti. Web derlemesi, lint, tip denetimi ve 18/18 birim testi başarılı.

## Birden fazla etkinlik rotası

- Aktivite ve gezi planlayıcıları aynı aralık için en çok üç farklı durak kombinasyonu üretiyor. Her rota sabit etkinlik saatlerini, mevcut takvimi, müsaitliği, bütçeyi ve doğrulanan ulaşım süresini denetliyor. Aynı gün farklı mekânlar arasındaki doğrulanmış yol süresine 5 dakika tampon uygulanıyor. Ulaşımı belirsiz rotalar açıkça işaretleniyor ve kesin bitiş saati olmayan ilanlar inceleme listesinde gösteriliyor. Rotanın değiştirilmesi, seçilen durakları yeniden doğrulayıp haritayı ve zaman çizelgesini güncelliyor. Haftalık harita çizgileri günlük rotalara ayrılıyor.
- 24 Aralık 2026 İzmir verisinde çakışan iki akşam etkinliği ayrı günlük seçeneklerde sunuldu. İkisini aynı plana ekleme isteği HTTP 409 ile reddedildi. 20–26 Aralık için gerçek ilanlarla altışar duraklı üç farklı rota üretildi. İkinci rota hem Edge mobilde hem masaüstünde seçildi, kaydedildi ve aynı durak sırasıyla yeniden açıldı. Manisa’daki canlı ORS yürüyüş denetiminde 726 saniye ve 31 çizgi noktası döndü.
- İki rota regresyon testiyle birim paketi 20/20 geçti. Tip denetimi, lint, web derlemesi ve izole Docker üzerinden REST, SOAP ve gRPC akışı başarılı.

## Etkinlik kataloğu ve ortak arayüz

- Ana sayfa, keşif ve etkinlik ayrıntısı SANA UYGUN’a özgü mor tonlu bileşenlerle yenilendi. Şehir araması iki sayfada ortak bileşen kullanıyor. Keşifte kategori kısayolları ilçe filtresini koruyor. Afişler kaynak bağlantısından kırpılmadan gösteriliyor. Gezi ve etkinlik planlayıcıları, oturum ekranları ve yönetim panelleri ortak renk, buton ve form stillerini kullanıyor. [Katalog referansı](https://www.bubilet.com.tr/zonguldak)
- Yerel web konteyneri yeniden derlendi ve sağlık kontrolünü geçti. Edge’de 390 ve 1440 piksel genişlikte Zonguldak’ın sekiz ilçesi, kategori seçimi ve harita işaretleri, İzmir’de liste ve ayrıntıda özgün afiş, Manisa’da 25 Aralık gerçek etkinlik rotası ve İzmir’de 24 Aralık alternatif rota seçimi ve yeniden doğrulama başarılı. Rota oluşturma ve katalog araması aynı buton rengini kullanıyor. İzmir kataloğu 360, 390, 768, 1280 ve 1440 pikselde yatay taşma göstermedi.
- Şehir filtresi ve klavye odak testleri 2/2, birim testleri 20/20 geçti. Lint, tip denetimi ve üretim derlemesi başarılı.

## Yeşil tema ve ana sayfa arka planı

- Ortak mor tonların yerini yeşil tema aldı. Paylaşılan hareketli arka plan Vue’ya uyarlandı ve yalnızca ana sayfanın arama paneline yerleştirildi. Efekt beyazı `#75E667`, `#41DB2E` ve `#7CD1A7` ile karıştırıyor. Azaltılmış hareket tercihinde sabit kare, WebGL yoksa aynı renklerden oluşan CSS geçişi gösteriliyor.
- Yerel web konteyneri sağlık kontrolünü geçti. Edge’de 1440 pikselde animasyon, imleç tepkisi ve Manisa araması doğrulandı. 390 pikselde azaltılmış hareket, Zonguldak seçimi ve yatay taşma kontrolü başarılı. WebGL kapalıyken yeşil geçiş ve İzmir araması çalıştı. Lint, tip denetimi, web derlemesi, 20 birim testi ve 2 tarayıcı regresyon testi geçti.
- Ortak vurgu `#41DB2E` olarak güncellendi. Edge’de 1440 ve 390 pikselde arama ve giriş butonları, logo işareti, seçili kategori, mobil menü ve seçili rota aynı renk değerini kullandı. Üretim derlemesi, yerel sağlık kontrolü, şehir araması, gerçek rota üretimi ve iki tarayıcı regresyon testi başarılı.

## Alidade Smooth harita görünümü

- Leaflet haritası varsayılan olarak Stadia Maps Alidade Smooth katmanını kullanıyor. Normal ve yüksek çözünürlüklü karolar, 20 yakınlaştırma seviyesi ve kaynak atıfları etkin. Pinler koyu yeşil `#103D29`. Yaklaşık konum pinlerinin kenarı kesik çizgili. [Alidade Smooth belgeleri](https://docs.stadiamaps.com/map-styles/alidade-smooth/)
- Yerel Edge testinde 1440 pikselde 256 piksellik, 390 pikselde 512 piksellik Stadia karoları HTTP 200 ile yüklendi. Manisa’nın yaklaşık konum pininden etkinlik ayrıntısı açıldı ve Ulupark’ın gerçek mekân pini doğrulandı. Sağlık kontrolü, Compose yapılandırma testi, lint, tip denetimi, web derlemesi ve 20 birim testi başarılı.

## Giriş ve kayıt arayüzü

- Giriş ve kayıt sayfaları ortak SANA UYGUN üst menüsüne bağlandı. Orta koyu yeşil hesap geçiş paneli ve beyaz form, genişliği sınırlı kartta yer alıyor. Telefonda form üstte gösteriliyor. Parola görünürlüğü değiştirilebiliyor ve sayfalar arasında geçişte dönüş yolu korunuyor.
- Yerel Edge’de gerçek hesap kaydı ve ankete geçiş, hatalı parola bildirimi, doğru parolayla giriş ve `/gezi` sayfasına dönüş doğrulandı. Giriş ekranında 360–1440 piksel aralığında yatay taşma görülmedi. Yerel web sağlık kontrolü, lint, tip denetimi, üretim derlemesi, 20 birim testi ve 3 tarayıcı regresyon testi başarılı.
- Giriş ve kayıt geçişindeki yeşil daire örnekteki boyut ve sürelerle geri getirildi. Edge’de 1440 pikselde 1,8 saniyelik yatay ve 390 pikselde 2 saniyelik dikey geçişte kart ölçüleri ve daire ölçeği her iki yönde sabit kaldı. Azaltılmış hareket, gerçek giriş ve kayıt akışları ve üç tarayıcı regresyon testi geçti.

## Grup teslim paketi

- Kaynak kodu, yerel kurulum betikleri, 81 ildeki 15.805 kaynaklı katalog kaydı, Manisa yol kesiti ve proje kanıtları ZIP’e alındı. Canlı kullanıcı ve oturum kayıtları ile yerel sırlar pakete taşınmadı. [Başlangıç](../BASLA.md) · [Sunum rehberi](SUNUM_REHBERI.md)
- Windows Docker’da ZIP’ten boş veritabanı kurulumu, 18 migration, gerçek katalog, demo rolleri, REST, SOAP, gRPC ve 5/5 SQL rubriği doğrulandı. Paketli yerel ORS ile 6 duraklı ve 386 noktalı gezi rotası ve çalışan SOAP WSDL adresi doğrulandı. [Temiz kurulum çıktısı](evidence/teslim-zip.txt)
