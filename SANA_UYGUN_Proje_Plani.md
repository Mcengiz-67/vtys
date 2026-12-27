# SANA UYGUN — Codex geliştirme planı

**Sürüm:** 1.1 · **Tarih:** 13 Aralık 2026  
**Proje:** Kişiselleştirilmiş Akıllı Şehir Etkinlik ve Fırsat Platformu  
**Slogan:** Doğru fırsat, doğru kişiye, doğru zamanda.  
**Durum:** Geliştirme planı gözden geçirildi. Uygulama, canlı entegrasyonlar ve ders teslim kanıtları geliştirme aşamasında doğrulanacak.

## 0. Codex için çalışma talimatı

Bu dosya projenin kapsamı, mimarisi ve kabul kriterleri için ana başvuru belgesidir. Ek A, kullanıcının orijinal proje konusu metnidir; oradaki 12 temel ve 14 ekstra özellik korunacaktır. Aşağıdaki kararlar bu kapsamı somutlaştırır. Ürün kapsamı Ek A ile sınırlıdır. Zorunlu ders isterlerinden hiçbirini kaldırma. Ek A işlevsel kapsamın kaynağıdır. Bu plan, uygulama kararlarını ve kabul testlerini tanımlar. Çelişki veya engeli `docs/DECISIONS.md` ve `docs/PROGRESS.md` içinde kaydet ve bağımsız işlere devam et. Entegrasyon veya test kanıtı yalnız gerçek çalışma çıktısına dayanır.

- Mevcut bir repo varsa önce incele; kullanıcıya ait değişiklikleri silme. Boşsa §2.2'deki yapıyla başla. Kullanılan araç sürümlerini ve başlatma komutlarını README'de kaydet.
- Kodlamadan önce mimari diyagramı, ER diyagramı, servis sözleşmeleri, sayfa haritası, wireframe'ler ve kullanıcı akışlarını oluştur. Frontend için aşağıdaki bağımsızlık kuralları bağlayıcıdır. Kullanıcı daha sonra tasarım referansı verirse iş kurallarını değiştirmeden uygula.
- Aşamaları §11 sırasıyla gerçekleştir. Her aşamada o aşamaya ait çalışır çıktı ve doğrulama üret. Dış bağımlılıkları ilk kurulumda kontrol et. Anahtar yoksa ilgili canlı testi beklemede göster ve bağımsız akışları ilerlet. Yalnızca taslak, boş sayfa, sahte buton, statik istatistik veya kullanılmayan SQL nesnesi bırakma.
- Her aşama sonrası lint, typecheck ve ilgili testleri çalıştır; çalıştırılamayanları dürüstçe kaydet. Başarı iddiası ancak çalıştırılmış kanıta dayanır. Sıradaki aşamaya geçmeden kritik hataları düzelt.
- Gizli anahtarları kaynak koda yazma. Bağımlılıkların uyumlu, kararlı sürümlerini seç ve kilit dosyasını commit et. Gerçek kurum verisi yoksa açıkça etiketlenmiş demo veri kullan.

## 1. Bağlayıcı ders isterleri

### 1.1 SOA

- Altı katmanlı SOA tasarımı, Node.js ile API, Vue.js ile web arayüzü, SOAP ve gRPC ile gerçek ağ iletişimi ve en az bir hazır harici API'nin uygulama akışında canlı kullanımı.
- SOAP için WSDL/XML, gRPC için `.proto` sözleşmesi, REST için OpenAPI sözleşmesi teslim edilecek. Her protokolün gerçek uygulama akışı ve entegrasyon testi olacak.
- §2.1, sohbette seçilen altı mantıksal katmanı gösterir. Dersin resmi katman şeması erişilebilir olduğunda isim ve sorumluluk eşlemesini onunla karşılaştır. Altı katman ayrı süreç sayısı ifade etmez.
- Paylaşılan sohbette görünen mimari özet, en az bir hazır harici API kullanımını ister. Eski ProgrammableWeb dizinine ilişkin özel bir kaynak şartı varsa öğretim elemanının yönergesinden doğrulanır. Sağlayıcı dokümanları §13'te.

### 1.2 PostgreSQL seçeneği (100 puanlık kontrol)

| İster | Puan | Uygulama / teslim kanıtı |
|---|---:|---|
| En az 6 varlık | 10 | §4 tabloları, ERD ve migration |
| Normalizasyon ve ER modeli | 10 | 3NF, çoktan çoğa köprü tabloları; ERD ve gerekçe |
| Anahtarlar ve veri bütünlüğü | 10 | PK, FK, transaction, silme davranışları |
| En az 5 constraint, en az 3 tür | 10 | PK, FK, UNIQUE, CHECK, NOT NULL; negatif SQL testleri |
| Sorgu performansı | 10 | İndeksler ve EXPLAIN ANALYZE karşılaştırması |
| En az 2 stored procedure | 10 | 3 gerçek CALL akışı, SQL ve entegrasyon testi |
| En az 5 view | 10 | 7 görünüm, 6 uygulama sorgusu ve maskeli rapor rolüyle gerçek sorgu |
| En az 2 kullanıcı fonksiyonu | 10 | 4 SQL/PLpgSQL fonksiyonu, gerçek çağrılar |
| Yetkilendirme ve maskeleme | 10 | DB rolleri, GRANT/REVOKE, RLS, maskeli view, uygulama RBAC |
| Ön yüz | 10 | Ayrı, responsive Vue web uygulaması ve E2E testleri |

Puan tablosu paylaşılan sohbetteki ilişkisel veritabanı rubriğini PostgreSQL'e eşler. Her madde için §12.4'te belirtilen uygulama ve test kanıtı hazırlanır.

## 2. Teknoloji ve mimari

| Alan | Seçim |
|---|---|
| Frontend | Vue 3, Vite, TypeScript, Vue Router, Pinia, Tailwind CSS |
| Backend | Node.js (kararlı LTS), Express, TypeScript |
| Veri | PostgreSQL 17'nin güncel bakım sürümü; `pg` sürücüsü, parametreli SQL, sürümlü SQL migration |
| Protokoller | REST/JSON, SOAP 1.1 WSDL, gRPC HTTP/2 Protocol Buffers |
| SOAP / gRPC araçları | `soap` (node-soap), `@grpc/grpc-js`, `@grpc/proto-loader` veya tip üretimi |
| Auth ve doğrulama | JWT kısa ömürlü erişim, döndürülen refresh token, Argon2id parola hash, Zod veya eşdeğer |
| Dokümantasyon | OpenAPI 3.x + Swagger UI, WSDL, proto, Mermaid |
| Test | Vitest, Supertest, Playwright, gerçek PostgreSQL ve ağ protokolü entegrasyon testleri |
| Harita | Leaflet kararlı sürüm, OpenStreetMap tabanlı tile sağlayıcısı |
| Çalıştırma | Docker Compose, npm workspaces, Git/GitHub |

Ek bir DB, Redis, Kubernetes veya ücretli AI servisi zorunlu değildir. Tek PostgreSQL instance, şema/rol ayrımı ve bağımsız süreçler ders projesi ölçeği için yeterlidir. Yerel geliştirme, CI ve demo aynı PostgreSQL ana sürümünü ve sabitlenmiş Compose imajını kullanır. Node.js sürümü ve npm bağımlılıkları repo içinde sabitlenir.

### 2.1 Altı katman

| Katman | Sorumluluk | Sınır |
|---|---|---|
| 6 — Sunum | Vue sayfaları, bileşenler, router, state | Uygulama verileri REST sözleşmesinden, harita döşemeleri yapılandırılmış sağlayıcıdan gelir |
| 5 — API ve erişim | Express gateway, REST, auth, rate limit, DTO doğrulama | Controller kullanım senaryosunu çağırır |
| 4 — İş süreçleri | Kullanım senaryoları, servis orkestrasyonu | Taşıma protokolü/SQL ayrıntısından bağımsız |
| 3 — Servis | Kurum/etkinlik SOAP, öneri/planlama gRPC, hesap ve katalog modülleri | Sözleşmeler, domain kuralları; ağ üzerinden gerçek SOAP/gRPC çağrıları |
| 2 — Veri erişimi ve entegrasyon | Repository, SQL, hava/rota adaptörleri, cache | Parametreli sorgu, timeout, normalize veri |
| 1 — Veri | PostgreSQL tabloları, view, procedure, function, index, role | Uygun DB yetkisi; frontend erişimi yok |

```mermaid
flowchart TD
  UI[6 Vue web] -->|REST JSON| GW[5 Express Gateway]
  GW --> UC[4 Use cases]
  UC -->|SOAP XML| SOAP[3 Kurum Etkinlik servisi]
  UC -->|gRPC Protobuf| GRPC[3 Öneri Planlama servisi]
  UC --> CORE[3 Hesap / katalog / takvim / admin modülleri]
  WORKER[Bildirim worker] --> REP
  SOAP --> REP[2 Repository ve entegrasyon]
  GRPC --> REP
  CORE --> REP
  REP --> DB[(1 PostgreSQL)]
  REP --> WEATHER[Open-Meteo]
  REP --> ROUTE[OpenRouteService]
  UI -->|Harita katmanı| TILES[OSM tile sağlayıcısı]
```

Çizim mantıksal katmanları gösterir; kodda gateway, SOAP ve gRPC bağımsız süreç/container olacak. Core destek servisleri gateway içinde modüler çalışabilir. Worker ayrı süreçte bildirimleri işler. Veri erişimi kütüphanesi ortak tip ve repository altyapısı sağlayabilir fakat her süreç kendi sınırlı DB rolü ile bağlanır. Servisler birbirinin kodunu doğrudan çağırarak SOAP/gRPC'yi atlayamaz.

### 2.2 Repo yapısı

```text
sana-uygun/
  apps/web/                 # Vue, Vite, sadece REST istemcisi
  apps/api-gateway/         # HTTP, auth, use cases, core servisleri
  services/institution-soap/
  services/recommendation-grpc/
  services/notification-worker/
  packages/contracts/       # openapi.yaml, institution.wsdl, recommendation.proto
  packages/domain/          # domain tipleri, saf kurallar
  packages/data-access/     # repository ve DB pool altyapısı
  packages/integrations/    # weather, route, geocoding adaptörleri
  db/migrations/            # schema, constraints, views, functions, procedures, roles
  db/seeds/                 # deterministik demo verileri
  db/tests/                 # SQL testleri, performans raporu
  tests/integration/        # gerçek DB ve SOAP/gRPC ağ çağrıları
  tests/e2e/
  docs/                     # ADR, ERD, UI, akışlar, test/kanıt, ilerleme
  compose.yaml
  .env.example
  package.json
  package-lock.json
  README.md
```

`apps/web/src/` altında `pages`, `layouts`, `components/ui`, `components/features`, `features`, `router`, `stores`, `api`, `styles`, `assets`, `types` ayrımı. `api` katmanı sözleşmeden üretilen veya doğrulanan tipleri kullanır; servis içi domain ve repository kodu frontend paketine girmez.

## 3. Fonksiyonel kapsam ve kabul kriterleri

Tüm ekranlar Türkçe ve mobil uyumlu. Tarih ve saat ekranda `Europe/Istanbul`, veritabanındaki anlar `timestamptz` olarak tutulur. Yerel açılış ve müsaitlik saatleri planlama gününün saat diliminde değerlendirilir. TRY tutarları DB'de `numeric(12,2)`, API ve hesaplamada tam sayı kuruş olarak taşınır. `0` ücretsiz, `null` bilinmeyen maliyettir. Etkinliğin yayın durumu `draft | published | cancelled | archived`. Geçmiş etkinlik ve başvuru kapanışı tarihlerden türetilir. Her etkinlik değişikliği sürümü artırır. Kesin tarih/yer verilmemiş ilan katalogda açık etiketle görünebilir. Zamanı bilinmeyen ilan takvime ve zaman doğrulamalı planlara aday olmaz.

### 3.1 Temel özellikler

| ID | Özellik | İşleyiş ve kabul |
|---|---|---|
| F01 | Kayıt, giriş, profil | Kayıt sonrası vatandaş rolü, login/logout/refresh ve hesap sahibinin profilini güncellemesi (§5) |
| F02 | Kişiselleştirme anketi | Yaş aralığı, konum, statü, eğitim, ilgi/kategori, bütçe, boş zaman, mesafe, erişilebilirlik (isteğe bağlı), hedef; kaydet ve sonra düzenle |
| F03 | Katalog | Kurum, kategori, tüm Ek A alanları ve eksik bilgi etiketi. Keşfet aktif ilanları gösterir. Daha önce kaydedilmiş iptal veya geçmiş ilan durum etiketiyle açılır |
| F04 | Kişisel öneriler | §7 puanı ve açıklama; farklı profiller farklı sıralama; gRPC gerçek çağrı |
| F05 | Uygunluk | Uygun/Uygun değil/Kontrol gerekli ve gerekçeler. Başvuru durumu ile kişisel bütçe ve mesafe ayrı gösterilir |
| F06 | Arama, filtre | İsim/kurum, şehir/ilçe, kategori, tarih/saat, ücret, mesafe, uygunluk ve nitelik filtreleri. Filtreler sayfalamadan önce uygulanır. Kişisel uygunluk için oturum gerekir |
| F07 | Resmi başvuru | Kurumun yayımladığı geçerli bağlantıyı aç. Yalnız izinli HTTPS bağlantısı açılır. Demo bağlantısı etiketlenir. Başvuru kapalıysa durum gösterilir. Tıklama ayrı ölçülür |
| F08 | Favoriler | Ekle/kaldır, tekrar eklemede duplikasyon yok; liste yalnız sahibine ait |
| F09 | Harita | Filtreyle uyumlu pinler ve detay bağlantısı; mesafe ve konumsuz ilanlar için uygun metin; liste alternatifi |
| F10 | Takvim ve bildirim | Etkinlik ekle/kaldır; çakışma uyarısı; tarih/son başvuru hatırlatması, değişiklik/iptal, takip edilen kurum yeni etkinliği; okundu durumu |
| F11 | Kurum paneli | Yalnız üyeliği bulunan kurumun ilanları. SOAP üzerinden oluştur, düzenle, yayımla, iptal et, arşivle ve listele. Koşul, belge ve kurum istatistiği |
| F12 | Admin ve rapor | Kullanıcı/kurum/kategori/etkinlik yönetimi, kurum doğrulama/rozet, hatalı ilan bildirimlerini inceleme; §8 gerçek istatistikler |

### 3.2 Ek özellikler

| ID | Özellik | İşleyiş ve kabul |
|---|---|---|
| E01 | Alternatif öneriler | Başvuru koşulu, bütçe veya mesafe uyuşmazlığına göre benzer adaylar. Adayların başvuru uygunluğu ve kişisel tercih uyumu ayrı gösterilir |
| E02 | Birlikte etkinlik | Süreli davet bağlantısı ve her katılımcının açık onayı. Ortak zaman, uygunluk, bütçe ve mesafe birlikte değerlendirilir. Sonuçlar grup düzeyinde gösterilir |
| E03 | Günlük/haftalık plan | Günlük veya haftalık kapsamda uygun saat, ilgi, bütçe ve ulaşımı denetleyen taslak. Kullanıcı kaydeder veya yeniden doğrulatarak düzenler |
| E04 | Gezi asistanı | Şehir, süre, bütçe, ilgi; yerel ziyaret noktaları + etkinlikler, açılış saatleri, ulaşım ve hava; sıralı rota ve harita |
| E05 | Hava durumuna göre öneri | Gerçek hava API verisi; açık/kapalı alan önceliği; bilinmiyorsa varsayım uyarısı |
| E06 | Bütçeye göre plan | Etkinlik ücretleri için üst sınır ve ücretsiz önceliği. Bilinen ulaşım maliyeti toplama eklenir. Belirsiz kalemler ve günlük/haftalık bütçe kapsamı gösterilir |
| E07 | Zaman çakışması | Aynı zaman aralığı ve bilinen ulaşım süresi; kullanıcı uyarılır; rota yoksa kesin çakışmasızlık iddiası yok |
| E08 | Belge kontrol listesi | Koşulları ve belgeleri kontrol listesinde göster. Kullanıcının işaretleri kendisine özel ve kalıcıdır. İşaretleme başvuru uygunluğunu değiştirmez |
| E09 | Değişiklik/iptal bildirimi | Kaydetmiş kullanıcılara tekil bildirim. İptal veya ertelemede alternatife geçiş |
| E10 | Kurum takibi | Takip et/kaldır; yeni yayın bildirimleri |
| E11 | Katılım geçmişi | Kullanıcı beyanı, tarih/kategori/kurum; geçmiş önerilere katkı; doğrulanmış katılım olarak sunma |
| E12 | Hedefler | Hedef ekle/düzenle; kategori/ilgi ilişkisine göre öncelik |
| E13 | Güvenilir kurum rozeti | Admin doğrulaması, rozet ve doğrulama durumu; etkinliğin kesin güvenli olduğu garantisi değil |
| E14 | Hatalı ilan bildirimi | Sebep/açıklama, admin inceleme ve durum güncelleme; başka kullanıcının raporunu görme yok |

Kapsam dışı: resmi başvuru formu/kabul, ödeme, bilet satışı, belge yükleme, yeni sosyal ağ/mesajlaşma, yapay zeka model eğitimi, otomatik kaynak scraping. Kurum verisi sağlanmadıysa manuel kurum girişi ve demo verileri. Konum izni reddedilirse şehir/ilçe seçimi.

## 4. PostgreSQL veri modeli

Önerilen tablolar aşağıdadır; 6 varlık alt sınırının çok üzerindedir. Hepsine anlamlı kullanım, FK ve test ekle; sırf sayıyı artırmak için tablo oluşturma. ID'ler UUID veya tutarlı bigint; timestamp alanları gerektiğinde created_at/updated_at. `auth`, `catalog`, `planning`, `ops` gibi şemalarla sahiplik ayrılabilir. JSONB yalnızca esnek payload, önbellek ve snapshot gibi alanlarda; ilişkisel çekirdek 3NF.

| Tablo | Anahtarlar / önemli alanlar ve amaç |
|---|---|
| users | PK id; normalized email UNIQUE, password_hash, role, status |
| user_profiles | PK/FK user_id, display_name, age_min/max, city/district FK, statü, eğitim, bütçe, max_distance, erişilebilirlik tercihleri, onboarding ve müsaitlik beyan durumu |
| refresh_sessions | PK id, user FK, session_family_id, token_hash UNIQUE, expires_at, used_at, revoked_at |
| cities | PK id, name, code UNIQUE, harita merkezi nullable |
| districts | PK id, city FK, name, UNIQUE(city_id,name), harita merkezi nullable |
| categories | PK id, name UNIQUE |
| interests | PK id, name UNIQUE |
| user_interests | PK(user_id,interest_id), FKs |
| user_categories | PK(user_id,category_id), FKs |
| user_availability | PK id, user FK, weekday, local_start/end. Haftanın günü ISO 1–7 olarak tutulur |
| goals | PK id, user FK, title, status |
| goal_categories | PK(goal_id,category_id), FKs |
| institutions | PK id, name, city FK, official_url, verification status, verified_at/by. Varsa admin onaylı başvuru host'ları ayrı ilişkide |
| institution_application_hosts | PK(institution_id,hostname) ve kurum FK. Kurum alan adı dışındaki onaylı resmi başvuru servisleri |
| institution_members | PK(institution_id,user_id), FKs, permission/status |
| venues | PK id, district FK, name, address, lat/lon, accessibility details |
| venue_hours | PK id, venue FK, weekday, opens/closes, source/updated_at |
| events | PK id, institution/category FK, city FK ve varsa aynı şehrin district FK'sı, venue FK nullable, title, description, starts_at/ends_at nullable, fee/capacity/min_age/max_age nullable, application_required (yes/no/unknown), application_deadline ve application_url nullable, requirements_status (complete/unknown), indoor/outdoor/unknown, accessibility_info, status, version, published_at, updated_at, source/demo flag. Mekân varsa ilan şehri/ilçesiyle tutarlıdır. |
| event_interests | PK(event_id,interest_id), FKs |
| event_requirements | PK id, event FK, type, tipli değer, zorunluluk durumu, açıklama ve izinli operatör. Serbest metin manuel inceleme türüyle tutulur |
| event_documents | PK id, event FK, name, required flag |
| favorites | PK(user_id,event_id), FKs, created_at |
| institution_follows | PK(user_id,institution_id), FKs |
| calendar_entries | PK id, user/event FK, UNIQUE(user_id,event_id), created_at |
| attendance_history | PK(user_id,event_id), FKs, attended_at, self_reported |
| document_checklists | PK(user_id,document_id), FKs, checked_at |
| requirement_checklists | PK(user_id,requirement_id), FKs, checked_at |
| shared_groups | PK id, owner FK, title, expiry/status |
| shared_group_members | PK(group_id,user_id), FKs, consent_at, status ve joined_at |
| group_invites | PK id, group FK, token_hash UNIQUE, expires_at, used_at, used_by |
| places | PK id, venue/category FK, description, estimated_fee, duration, indoor/outdoor/unknown, source ve updated_at |
| plans | PK id, owner_id FK, group_id FK nullable, kind, start/end dates, budget ve kapsamı, ulaşım modu, version, hesaplanmış maliyet özeti |
| plan_items | PK id, plan FK, event/place FK'dan biri, sequence, start/end, created_at, event_version, ücret ve süre anlık görüntüsü, önceki duraktan ulaşım süresi/maliyeti nullable |
| notifications | PK id, user FK, event/institution optional FK, type, message, created_at, read_at, dedupe_key UNIQUE |
| outbox_events | PK id, aggregate id/type, event_version, payload, status, attempts, available_at, created_at, dedupe_key UNIQUE |
| event_reports | PK id, event/user FK, reason, description, status, reviewed_by/at |
| event_metrics | PK id, event FK, metric_type impression/view/apply_click, occurred_at, session_key ve exposure_id nullable, dedupe_key UNIQUE (§8) |
| provider_cache | PK(provider,cache_key), response JSONB, fetched_at, expires_at |

İlişkiler: city 1-N district; district 1-N venues; institution 1-N events; category 1-N events; user N-M interests/categories/events (favori, takvim, geçmiş ayrı); event 1-N requirements/documents; group N-M user; plan 1-N plan_items; event 1-N metric/report. `docs/ERD.md` içinde bütün ilişkileri crow's foot veya Mermaid ER ile çiz. Normalizasyonu örnekle açıkla: kurum adı etkinlikte çoğaltılmaz, ilçesi olan ilan ve kullanıcı profillerinde bileşik FK ile il/ilçe tutarlılığı, kullanıcı tercihleri köprü tablolarında; plan snapshot maliyetleri tarihsel kayıt amaçlı bilinçli kopyadır.

### 4.1 Constraint ve transaction

En az şu isimli iş kısıtları, PK/FK ve NOT NULL'a ek olarak uygulanır:

1. `uq_users_email` — normalize e-posta tekil; `uq_district_city_name`.
2. `ck_event_dates` — tarihlerin ikisi de varsa bitiş > başlangıç. `ck_event_deadline` — iki tarih de biliniyorsa son başvuru <= başlangıç. Yayın, başvuru ve zamanlama doğrulamaları ayrı uygulanır.
3. `ck_event_fee` — fee >= 0; `ck_capacity` — capacity > 0 (bilinmiyorsa null).
4. `ck_event_age` — yaşlar 0..120 ve min <= max (null sınır ayrı).
5. `ck_venue_coordinates` — lat [-90,90], lon [-180,180], ikisi birlikte null veya dolu.
6. `ck_availability` — ISO weekday 1..7, end > start; gece yarısını aşan tercih iki aralık.
7. `ck_plan_budget` — budget >= 0; `ck_plan_item_target` — event/place XOR; `uq_plan_sequence`.
8. `ck_report_status`, `ck_event_status`, `ck_user_role`, `ck_metrics_type` — izinli değerler.
9. Favoriler, takipler, üyelikler, kontrol listeleri ve takvim için bileşik unique/PK; `ck_profile_age` ve bütçe/mesafe sınırları.

Bağımlı köprülerde CASCADE. Geçmişe konu kurum, etkinlik ve hesaplar pasifleştirilir veya arşivlenir. Çekirdek geçmiş ilişkileri korunur. İlk yayın zamanı arşivleme ve iptalden sonra da saklanır. Böylece önceden açık olan bir ilan favori/takvim/geçmiş üzerinden durum etiketiyle açılabilir, taslak iç kayıtlar ise kapalı kalır. Düzenlemede değişmeyen koşul ve belge ID'leri korunur. İçeriği değişen madde için eski tamamlanma işareti taşınmaz.

İlan yazma işlemi ile outbox kaydı aynı transaction'da tamamlanır. Etkinlik ve plan güncellemelerinde `expectedVersion` ile eşzamanlı değişiklik denetlenir. Plan kaydında yetki, üyelik, etkinlik sürümleri ve ücretler transaction içinde yeniden okunur. Önceden hesaplanmış rota sonucu aynı nokta ve ulaşım modu için geçerliyse kullanılır. Dış API çağrısı sırasında DB kilidi tutulmaz. Taslak veya takvim çakışma ön kontrolünden sonra ilgili sürüm ya da kullanıcı takvimi değişirse kayıt yeniden değerlendirilir. Takvim yazımı kullanıcı bazında transaction kilidi altında yapılır. Manuel eklemede güncel çakışma uyarısına açık onay verilebilir. Üretilen plana örtüşen etkinlik eklenmez.

### 4.2 View'lar — en az 5; hedef 7

| View | Gerçek kullanım |
|---|---|
| v_active_events | Yayımlanmış ve bitişi geçmemiş veya bitişi bilinmeyen katalog kayıtları. Öneriye özel zaman/başvuru kuralları ayrıca uygulanır |
| v_event_details | Yayımlanmış katalog detayı. Vatandaşın kendi kayıtlarından açılan iptal/geçmiş detay yetkisi gateway'de ayrı değerlendirilir |
| v_popular_events | Gösterim, detay görüntüleme, tıklama ve favoriler etkinlik başına ayrı ön toplama |
| v_institution_statistics | Kurum panelinde yalnız izinli kurumun toplam/aktif etkinlik, gösterim, görüntüleme ve tıklama sayıları |
| v_category_statistics | Admin kategori raporu |
| v_platform_statistics | Admin genel kullanıcı, kurum, aktif etkinlik ve toplam metrik |
| v_masked_users | Admin kullanıcı listesi için maskeli e-posta ve hesap durumu. Parola hash'i, token ve özel profil sütunları view kapsamı dışında |

Ölçümleri birleştirmeden önce etkinlik başına ayrı topla. Tarih filtreli raporda `occurred_at` filtresi toplamadan önce uygulanır. Tüm zamanlar özetleri view'lardan, dönem kırılımları aynı tanımları kullanan parametreli sorgulardan gelir. Kurum görünümünün temel tabloları çağıran rolün kurum kapsamına tabidir (§5).

### 4.3 Stored procedure'ler — en az 2; hedef 3

- `sp_create_event(actor_id, institution_id, payload, INOUT event_id)` — üyelik/izin doğrula; etkinlik, koşul, belge kayıtları; yayımlanıyorsa outbox. SOAP CreateEvent çağrısında gerçek `CALL`.
- `sp_update_event(actor_id, event_id, expected_version, payload)` — kapsam, sürüm ve durum geçişi kontrolü. SOAP UpdateEvent/PublishEvent/ArchiveEvent ortak akışı. İlk yayın, yayımlanmış ilanın tarih/yer değişikliği ve yayımdan kaldırma için outbox.
- `sp_cancel_event(actor_id, event_id, expected_version, reason)` — durum iptal, outbox, idempotent davranış; SOAP CancelEvent. Tek transaction, procedure içerisinde bağımsız commit yok.

Durum geçişleri `draft → published`, `published → cancelled`, `draft/published/cancelled → archived`. Aynı yayımlama ya da iptal isteğinin tekrarı yeni bildirim üretmez. Kurum ve admin aynı durum kurallarını kullanır. Payload doğrulaması SOAP ve SQL katmanlarında yapılır. `actor_id` doğrulanmış servis bağlamından gelir ve DB işlem bağlamıyla eşleşir.

### 4.4 Kullanıcı tanımlı fonksiyonlar — en az 2; hedef 4

- `fn_event_eligibility(user_id,event_id)` → status + reasons: yaş bandı, statü, eğitim, tanımlı zorunlu koşullar ve eksik bilgi; gRPC uygunluk/öneri içinde. Kesin uygunsuzluk > bilinmeyen > uygun. Kullanıcı yaş bandı sınırı kesiyorsa unknown. Serbest metinle belirtilen zorunlu koşul doğrulanamıyorsa manuel inceleme gerekir. Kural ayrıntıları §7.1'de.
- `fn_calendar_conflicts(user_id,start_at,end_at,exclude_event_id)` → çakışan kayıtlar; `start1 < end2 AND start2 < end1`; gerçek takvim ve planlama çağrısı.
- `fn_mask_email(email)` → maskeli değer; view'da kullanım ve test.
- `fn_distance_km(lat1,lon1,lat2,lon2)` → Haversine doğrusal mesafe; null koordinat null; harita/aday filtreleme; ulaşım süresi değildir.

Uygunluk ve çakışma için tek kaynak SQL fonksiyonları; servisler gerekçeyi dönüştürür, kuralı kopyalayıp çelişki yaratmaz. Rota bazlı ulaşım çakışması SQL zaman kontrolünün üzerine servis adaptöründe uygulanır.

### 4.5 Performans

- B-tree: events(institution_id,status), events(category_id,starts_at), published events için kısmi index; venues(district_id); calendar_entries için mevcut UNIQUE(user_id,event_id); notifications(user_id,read_at,created_at); event_metrics(event_id,metric_type,occurred_at); outbox(status,available_at). FK erişim yolları için uygun indeksler.
- Türkçe arama: normalize edilmiş arama metni ve pg_trgm GIN (extension migration); arama davranışını Türkçe I/İ ile test et. Küçük veri setinde basit arama da çalışmalı.
- Parametreli sorgu, pagination (default 20 max 100), allowlisted sort, toplu repository sorguları, N+1 yok; DB connection pool.
- Ayrı performans seed'inde örneğin 10.000 etkinlik ve 100.000 metrik; `EXPLAIN (ANALYZE, BUFFERS)` ile arama, filtre, rapor ve takvim sorgusu için indeks öncesi/sonrası gerçek çıktı. Ölçüm aynı veri ve ortamda; iyileşme uydurma. Query planı ve sınırlamalar `docs/PERFORMANCE.md`.

## 5. Yetkilendirme, maskeleme, güvenlik

| Aktör | Yetki |
|---|---|
| Misafir | Yayımlanmış katalog, detay ve harita; kişisel alanlar yok |
| Vatandaş | Kendi profil/tercih/favori/takvim/plan/geçmiş/belge/bildirim/rapor kayıtları; onaylı grup üyeliği |
| Kurum yetkilisi | Yetkilendirildiği kurumun ilanları ve toplulaştırılmış metrikleri; başka kurum verisine yazma yok |
| Admin | Kurum ve üyelik onayı, kullanıcı durumları, kategori, ilan moderasyonu, rapor ve sistem istatistiği |


- Kayıt vatandaş hesabı açar. Admin ataması güvenli başlangıç kurulumu ile, kurum yetkisi `institution_members` kaydıyla verilir. Askıya alınan hesaplar korumalı isteklerde ve refresh sırasında reddedilir. Kurum üyeliği her kurum işleminde güncel kayıttan doğrulanır. Ekran yönlendirmeleri kullanıcı deneyimi içindir. Yetki kontrolü API ve ilgili serviste uygulanır.
- `db_migrator`, `db_gateway`, `db_institution`, `db_recommendation`, `db_worker` ve `db_report_reader` rolleri kullanılır. DDL sahipliği ayrı rol üzerinden yürür. Runtime rollerine yalnız gereken tablo/sütun, view ve rutin izinleri verilir. Admin raporları için gateway içindeki dar kapsamlı rapor işlemleri, uygulama düzeyinde admin yetkisi doğrulandıktan sonra ayrı `db_report_reader` bağlantı havuzunu kullanır.
- RLS bağlamı bağlantı havuzundan aynı işlem için alınan bağlantıda `SET LOCAL` veya `set_config(..., true)` ile kurulur. Eksik aktör bağlamı özel veriye erişim vermez. Sahiplik ve kurum üyeliği hem okuma hem yazmada test edilir. Testler superuser, tablo sahibi veya `BYPASSRLS` rolüyle yürütülmez. Kurum istatistik görünümünde `security_invoker = true` ve temel tablolarda dar sütun yetkileri ile çağıranın RLS politikaları uygulanır. Global rapor görünümü kurum rolüne açılmaz.
- `v_masked_users` için görünüm-üstü izin kullanan ayrı, giriş yapamayan sahip rol yalnız gereken kaynak sütunları ve ilgili RLS erişimini alır. `db_report_reader` yalnız görünümü ve gerekli rapor görünümlerini okuyabilir. Admin listesinin gördüğü maske, SQL rolüyle doğrulanır. Rapor rolünün ham `users` tablosu, parola ve oturum verilerine erişimi reddedilir.
- Öneri servisi grup hesaplaması için yalnız onaylı üyelerin gerekli tercihlerini kullanır. RLS'yi genişletmek yerine bu işe özel dar bir rutin veya sorgu yetkisi kullan. Grubun üyesi olmayan veya onayı kaldırılmış aktör veriye erişemez. `SECURITY DEFINER` gerektiğinde giriş yapamayan kısıtlı sahip rolü, güvenli sabit `search_path`, açık nesne adları, aktör kontrolü ve `PUBLIC EXECUTE` kaldırılması zorunludur.
- Kısa ömürlü erişim JWT'si bellekte tutulur. Refresh token hash'li kayda bağlanır ve bir transaction içinde döndürülür. İstemci eşzamanlı isteklerde tek yenileme çağrısı yürütür. Kullanılmış token tekrar sunulursa oturum ailesi iptal edilir. Refresh cookie HttpOnly, üretimde Secure ve SameSite=Lax, cookie tabanlı uçlarda Origin/CSRF koruması. Parolalar Argon2id ile hash'lenir. Giriş ve kayıt uçlarında hız limiti, payload sınırı ve girdi doğrulaması uygulanır.
- Üretimde ve yerelde aynı-origin REST tabanı `/api/v1` kullan. Vite veya dağıtım katmanı API'yi proxy'ler. Frontend ayrı paket olarak dağıtılabilir. Yönlendirme ve cookie davranışı gerçek tarayıcıyla doğrulanır.
- SOAP ve gRPC iç ağda çalışır. Gateway her iç isteğe hedef servise özel, kısa ömürlü ve imzalı aktör bağlamı ekler. Alıcı imza, hedef, süre ve işlem yetkisini doğrular. İstemciden gelen rol ya da kimlik iç servis kimliği olarak iletilmez. SOAP parser'ında DTD ve harici varlık çözümlemesi kapalıdır. gRPC çağrılarının süre sınırı vardır.
- Üretimde resmi başvuru linkleri HTTPS ve geçerli host gerektirir. Kurum yetkilisinin verdiği hedef linkin kuruma ait olduğunu doğrulama, URL biçimini doğrulamadan ayrı işlemdir. Üçüncü taraf resmi başvuru alan adı varsa admin onu kurumla ilişkilendirebilir. Dış URL sunucudan otomatik açılmaz. Yeni sekme bağlantısında `noopener noreferrer` kullanılır. Rozet kurum kaydının doğrulanma durumunu gösterir.
- Tam doğum tarihi ve konum geçmişi toplanmaz. Mesafe için istek anında verilen konum veya kullanıcının seçtiği ilçe merkezi kullanılır ve yaklaşık sonuç etiketlenir. Log ve dış servis isteklerinden kimlik, parola, token, grup üyeliği ve özel profil alanları çıkarılır. Harici hava sorgusu etkinlik/ziyaret noktası koordinatını, rota sorgusu yalnız rota için gereken durak koordinatlarını kullanır.

## 6. API ve servis sözleşmeleri

REST `/api/v1`, JSON, standart hata `{code,message,details?,requestId}`; auth 401, erişim 403, yok 404, conflict 409, doğrulama 422, upstream yoksa 503 veya açıkça belirtilen kısmi sonuç. Liste cevabı `{items,page,pageSize,total}`. Kullanıcının kişisel filtreleri, sabit sıralama ve toplam kayıt hesabı sayfalama öncesi aynı koşulları kullanır. OpenAPI'de tüm request/response, enum, auth ve örnekler; frontend API istemcisi buna bağlı. Aşağıdaki gruplarda gerekli tüm işlemleri tamamla.

| Yol grubu | İşlemler |
|---|---|
| `/auth` | POST register/login/refresh/logout; GET me |
| `/me/profile`, `/me/preferences` | GET/PATCH profil, anket ve tercihler |
| `/cities`, `/districts`, `/categories`, `/interests` | GET referans listeleri |
| `/events`, `/events/{id}` | GET katalog, arama, filtre ve detay. POST `impression`, `view`, `apply-click`, `report`. GET `eligibility`, `alternatives` |
| `/recommendations` | GET kişisel, filtreli öneriler |
| `/me/favorites`, `/me/calendar`, `/me/follows` | GET/POST/DELETE; takvim conflict preview |
| `/me/notifications` | GET liste, PATCH read, POST read-all |
| `/me/history`, `/me/goals` | GET/POST/PATCH/DELETE uygun kaynaklarda |
| `/me/checklists/{eventId}` | GET koşul ve belge maddeleri, tür/kimlik ve kişisel işaretler. PATCH kendi maddesinin işaretini güncelle |
| `/groups` | POST create/invite/join, GET own groups, POST consent/leave, GET recommendations |
| `/plans` | POST generate, POST save, GET list/detail, PATCH edit, DELETE. Aktivite/gezi türü ve açık bütçe kapsamı |
| `/places`, `/geo` | Şehir ziyaret noktaları ve harita görünüm sınırıyla sınırlı ilan sorgusu. Filtreler katalogla aynı. Sonuç sınırı aşıldığında yakınlaştırma veya liste yönlendirmesi |
| `/institutions` | GET public profile/events; kurum paneli list/create/update/cancel/publish/archive, stats |
| `/admin` | Kullanıcı durumları, kurum doğrulama/üyelik, kategori, etkinlik moderasyonu, rapor çözümü, istatistik |


Kurum yazma rotaları `/institutions/{institutionId}/events` ve `.../{eventId}` altındadır. Kurum paneli ve admin moderasyonu gerçek SOAP istemcisi üzerinden aynı iş kurallarına gider. Öneri, tek etkinlik uygunluğu, alternatif, grup, plan doğrulama ve çakışma rotaları gRPC istemcisini kullanır. Katalogdaki uygunluk filtresi tüm aday kümesinde aynı SQL kuralını toplu çalıştırır. Sayfalandırılmış her öğe için ayrı RPC yapılmaz.

`POST /events/{id}/apply-click` tıklama kaydını ve doğrulanmış hedefi döndürür. Sayaç yalnız gerçek tıklama eyleminde gönderilir. Ölçüm arızası başvuru bağlantısını erişilemez hâle getirmez. `/health/live` sürecin çalıştığını, `/health/ready` gerekli yerel bağımlılıkların hazır olduğunu gösterir. Dış sağlayıcı hataları ilgili özelliğin durumuna yansır.

### 6.1 SOAP — bağımsız InstitutionEventService

- `GetInstitution`, `ListInstitutionEvents`, `CreateEvent`, `UpdateEvent`, `PublishEvent`, `CancelEvent`, `ArchiveEvent`; document-literal WSDL, açık XSD tipleri, fault kodları, `expectedVersion` yazma için.
- Gateway `http://institution-soap:4001/soap` adresine gerçek SOAP XML request gönderir; `?wsdl` demo için iç ağda erişilebilir. Kurum rolü ve institution_id servis tarafından kontrol edilir. Başarı ve SOAP fault HTTP/REST hatasına çevrilir. Read ve write akışları gerçek DB nesnelerini çağırır.
- Test kapsamı gerçek XML istek/yanıtı, oluşturma, yayın, düzenleme, iptal, arşivleme, kurum sınırı ve eski sürüm fault'u. WSDL ve test logları `docs/evidence/` (gizli veri temizlenmiş).

### 6.2 gRPC — bağımsız RecommendationPlanningService

- RPC'ler: `GetRecommendations`, `ScoreEvent`, `CheckEligibility`, `GetAlternatives`, `GetGroupRecommendations`, `GenerateActivityPlan`, `GenerateTravelPlan`, `ValidatePlan`, `CheckConflicts`.
- `recommendation.proto` package `sanauygun.v1`; imzalı aktör bağlamı gRPC metadata'sında, iş isteğinde event/plan/group ID, `EligibilityStatus` (UNSPECIFIED/ELIGIBLE/INELIGIBLE/NEEDS_REVIEW), reason list, score/breakdown, date range, budget minor units, transport mode, plan item, unknown flags. Tarih için Timestamp veya açık ISO sözleşmesi, para için integer kuruş veya decimal string; unknown ücret için optional field.
- Gateway `recommendation-grpc:50051` adresine gerçek HTTP/2 RPC. Aktör bağlamı güvenli metadata, deadline ve hata mapping. Servis kendi read scope ve grup onayını doğrular; plan taslağı döndürür, gateway yetkili `POST /plans` ile transaction kaydeder.
- Test kapsamı iki farklı profil, uygunsuz ve belirsiz sonuç, onaylı grup, bütçe ve zaman doğrulaması ile servis kesintisi. `grpcurl` veya test istemcisi ile örnek kanıt.

## 7. Öneri, planlama ve harici API algoritmaları

### 7.1 Uygunluk ile tercih ayrımı


Başvuru uygunluğu, başvuru durumu ve kişisel tercih uyumu üç farklı sonuçtur. Yaş, statü, eğitim ve yapılandırılmış zorunlu koşullar için tek kural `fn_event_eligibility` içindedir. Aynı yayın için tekil uygunluk, filtre, alternatif ve plan aynı kuralı kullanır.

1. Bilinen en az bir zorunlu şart karşılanmıyorsa `INELIGIBLE`. Örneğin 13–17 yaş bandı, 18+ şartıyla kesişmez.
2. Kesin uygunsuzluk yoksa ve bir zorunlu şartın sonucu belirsizse `NEEDS_REVIEW`. Örneğin yaş aralığı sınırı kesiyor, profil alanı eksik, bir zorunlu şart yalnız serbest metin veya kurum ilan koşullarını henüz doğrulamamış.
3. Kurum koşulları eksiksiz işaretlediyse ve tüm zorunlu şartlar karşılanıyorsa `ELIGIBLE`. Açıkça “zorunlu şart yok” denen etkinlik de bu duruma girer. Boş koşul listesi, `requirements_status = unknown` iken bu sonucu üretmez.

Kapasite boş kontenjan bilgisinden farklıdır. Başvuru kapanışı veya iptal ilan durumuyla gösterilir ve aktif öneri/plan adayından çıkarılır. Başvurusuz etkinlikte son başvuru tarihi beklenmez. Başvuru gereken ve tarihi bilinmeyen etkinlikte durum “Son başvuru tarihi bilinmiyor” olur, kesin açık diye sunulmaz. Son tarih eşitliğinde başvuru kapanmış sayılır. Bütçe ve mesafe aşımları kişisel uyumsuzluk, müsaitlik ise zaman uyumsuzluğu olarak gösterilir. Nihai başvuru ve kabul kararı kuruma aittir.

### 7.2 Puanlama (başlangıç ağırlıkları)

| Bileşen | Ağırlık | Normalizasyon |
|---|---:|---|
| İlgi/kategori | 30 | Etkinlik ilgi eşleşmesi ve kategori tercihi, 0..1 |
| Hedef | 20 | Goal category ile uyum, 0..1 |
| Konum/mesafe | 15 | Max mesafeye göre azalan değer, 0..1 |
| Bütçe | 15 | Bilinen ücret/tercih; ücretsiz önceliği seçilebilir |
| Boş zaman | 10 | Verilmiş müsaitlik ile örtüşme. Beyan eksikse bilinmiyor |
| Hava | 5 | Açık/kapalı ve tahmin koşulu |
| Katılım geçmişi | 5 | Geçmiş kategori ilgisi; yeni kullanıcıya cezalandırma yok |

Bilinen bileşenler için `score = round(100 * sum(w*s)/sum(w))`; eksik bileşeni 0 sayma, ağırlığı bilinenlere yeniden dağıt; hiç bilinen bileşen yoksa genel popülerlik/başlangıç kataloğu ve “kişiselleştirme için veri yetersiz” etiketi. Ağırlıklar yapılandırılabilir ve algoritma sürümü belgelenir. Yüksek eşleşme resmi uygunluğu değiştirmez. Kişisel öneride bilinen uygunsuz aday ana listeden çıkarılır. Kesin uygunlar puan, yaklaşan tarih ve ID ile sıralanır. Kontrol gerekenler durum etiketiyle ayrı sunulur. Öneri açıklaması en güçlü 2-3 gerçek bileşen ve bilinmeyenler. Testler: deterministik sonuç, eşitlik sırası, missing weather, farklı profiller, bütçe sıfır.

### 7.3 Alternatif ve ortak öneri


Bir etkinlikte başvuru koşulu karşılanmıyor, bütçe aşılıyor veya mesafe tercihi geçiliyorsa alternatif aramasını kullan. Önce kaynağı çıkar, ardından yakın tarih ve aynı/ilgili kategoriyle adayları seç. Alternatifin başvuru koşulu ve bilinen kişisel sınırları karşılaması gerekir. Eksik ücret, mesafe veya şart taşıyan seçenekler “Kontrol gerekli” olarak sunulabilir. Geçerli aday yoksa bunu açıkça göster.

Davet tek kullanımlık ve sürelidir. Kabul ile üyelik yaratılması aynı transaction'da tamamlanır. Grubun oluşturucusu dahil aktif katılımcıların her biri onay verir. Bekleyen davet sahibi hesaplamaya katılmaz. Önceden kabul etmiş bir üye onayını geri çektiğinde o üyeyi içeren ortak sonuç yeniden kullanılamaz. Ayrılan üye grup ve kayıtlı ortak plan erişimini kaybeder.

Ortak öneri için her onaylı üyenin başvuru uygunluğu, kişi başı ücret ve kendi bütçe/mesafe sınırları ile müsaitlik kesişimi hesaplanır. Takvimde ilgili saat doluysa o aralık ortak müsait sayılmaz. Eksik beyan, herkes için uygun olduğu işaretini üretmez. Başvuru şartları ya da ortak zaman kesinleşmemişse ayrı kontrol durumu gösterilir. Ortak sonuç puanı `0.6 * min(memberScores) + 0.4 * avg(memberScores)`. Açıklama yalnız ortak gerekçeleri içerir. Ham profil, bireysel puan, ret nedeni ve özel takvim paylaşılmaz. Ortak plan verisine yalnız aktif onaylı üyeler erişir. Sahip düzenler ve kaydeder. Her üye kendi takvimine eklemeyi kendisi onaylar.

### 7.4 Günlük/haftalık aktivite ve gezi planı


- Günlük kapsam bir yerel takvim günü, haftalık kapsam seçilen tarihten başlayan yedi gündür. Kullanıcı saat aralığı, şehir, isteğe bağlı başlangıç ve bitiş durakları, kişi başı TRY bütçe ve bütçenin günlük mü, seçilen haftanın tamamı için mi geçerli olduğunu seçer. Ulaşım modu yürüme veya sürüş, grup seçimi isteğe bağlı. Grup için etkinlik ücreti kişi başı değerlendirilir ve mevcut bireysel sınırlar korunur. Müsaitlik beyanı eksik kişisel planda kullanıcının açıkça verdiği saat aralığı kullanılır.
- Aktivite planında takvime uyabilen etkinlikler ve katalogdaki ziyaret noktaları değerlendirilir. Gezi asistanı aynı adayları seçilen gezi şehrine göre sınırlar ve durakları sıralı rota olarak gösterir. Açılış saatleri iki plan türünde de uygulanır. Etkinlik saati sabittir, ziyaret mekânın bilinen açık olduğu aralığa yerleşir. Açılış saati veya ziyaret süresi bilinmiyorsa kesin zamanlı taslağa eklenmez. Geçmiş, iptal edilmiş, saati bilinmeyen ve kesin uygunsuz ilan dışlanır. Başvuru durumu belirsiz aday kullanıcının incelemesine sunulur ve kesin uygun plana otomatik alınmaz.
- Önce uygun, zamanı ve ücreti bilinen adayları puanla. En fazla 30 adayla başla, başlangıç/bitiş noktalarını da hesaba katarak ORS matrisinin güncel sağlayıcı sınırlarına uy. Basit deterministik yerleştirme ile adayları sırayla yalnız zaman ve bütçe koşullarını koruyan boşluklara ekle. İlk sürüm için yeterli olan bu yöntem global optimum aramaz. GeoJSON çizgisini seçilmiş duraklar için iste.
- Slotlar `[başlangıç, bitiş)` olarak değerlendirilir. İki farklı yer arasında önceki etkinliğin bitişi + tahmini ulaşım + ayarlanabilir tampon, sonraki etkinliğin başlangıcını aşmamalı. Mevcut takvimdeki önceki ve sonraki kayıtlarla da karşılaştır. Aynı mekân için yol süresi 0. Ulaşım bilinmiyorsa yalnız saat örtüşmesi kesin olarak değerlendirilebilir. Kullanıcıya “Ulaşım süresi doğrulanamadı” durumu gösterilir. Gezi taslağında bu durum, haritada rota yerine duraklar ve listelenen saatlerle sunulur. Kesin ulaşım uygunluğu kabulü canlı rota testine bağlıdır.
- Etkinlik ve ziyaret ücretleri bilinmeden kesin bütçeli plana öğe alınmaz. Bilinen ulaşım maliyetini aynı toplama ekle. ORS süre ve mesafe sağlar. Ulaşım maliyeti için ayrı kaynak veya kullanıcı tahmini yoksa kalemi bilinmiyor göster ve yalnız bilinen toplamı bildir. Ücretler günlük bütçede her güne, haftalık bütçede seçilen aralığın tamamına göre denetlenir. Ücretsiz tercih eşit puanlı adaylar için öncelik verebilir.
- Sunucu kaydetme ve düzenlemede planı yeniden doğrular ve toplamları kendisi hesaplar. O anda geçerli ilan sürümü, katılımcı onayı, erişim, takvim, açılış saatleri ve maliyetler kullanılır. API'de güncelleme sürümü ve varsa kullanıcıya gösterilen belirsizlik onayı taşınır. İlan değişikliklerinde kayıtlı planın ilgili maddesi yeniden kontrol gerektirir. Hiç geçerli plan çıkmazsa uygun aday bulunamadığı ve hangi kısıtların etkilediği gösterilir.

### 7.5 Harici API'ler

| Sağlayıcı | Entegrasyon | Davranış |
|---|---|---|
| Open-Meteo Forecast | Backend `GET https://api.open-meteo.com/v1/forecast` lat/lon, saatlik `temperature_2m,precipitation_probability,weather_code,wind_speed_10m`, `timezone=GMT` | Etkinlik ve ziyaret saatleri UTC zamanıyla eşleştirilir. Başlangıç kuralı, yağış olasılığı %60 ve üzerindeyken açık alan yerine kapalı alanı öne çıkarır. Tahmin ufku dışı ve eksik/geçersiz veri bilinmiyor. Önbellek örn. 30 dk, ücretsiz uç için sağlayıcı kullanım koşulları geçerli |
| OpenRouteService | Backend `POST /v2/matrix/{profile}`, `POST /v2/directions/{profile}/geojson`; eğitim demosunda mekân koordinatları katalogdan | Key `.env` içinde; lon/lat sırası; yaya/sürüş profili; süre ve mesafe tahmini, GeoJSON; timeout/cache/quota |
| OpenStreetMap + Leaflet | Frontend yapılandırılabilir tile URL ve attribution | Düşük trafikli demoda görünür atıf, geçerli Referer ve HTTP önbelleği. Çevrim dışı döşeme indirme kapsam dışı. Sağlayıcı URL'si ve atıf yapılandırılabilir |


Yer/ziyaret noktalarının ücret ve açılış saatleri kurum veya demo katalog verisinden, kaynak ve son güncelleme bilgisiyle gelir. Buradaki hava ve rota API'leri canlı etkinlik ilan kaynağı değildir. Weather/route adaptörleri sağlayıcı sonucunu `available | unknown | stale` olarak normalize eder. Sınırlı timeout ve yeniden deneme, önbellek, kota ve gizli bilgi içermeyen hata kaydı kullanılır. Rota hata verdiğinde harita pinleri ve doğrusal mesafe gösterilebilir. Bu mesafe yol süresi hesabında kullanılmaz.

Open-Meteo canlı yanıtı ve bir açık/kapalı alan önerisine etkisi harici API ders kanıtıdır. ORS anahtarı yoksa rota entegrasyonu için canlı kanıt beklemede kalır. Deterministik fixture'lar testte ve açıkça etiketli demo kipinde kullanılabilir. ORS tam gezi akışında canlı süre, mesafe ve çizgi ile doğrulanır. Sağlayıcı anahtarı yalnız sunucuda bulunur.

## 8. Bildirimler ve raporlama


- İlk yayın, tarih/konum değişikliği, iptal ve yayımdan kaldırma olaylarını ilan işlemiyle aynı transaction'da outbox'a yaz. İlk yayın, ilan yayımlandığında takip eden ve işleme anında hâlâ takipte olan kullanıcılara gider. Bu karşılaştırma için takip başlangıç zamanı saklanır. Değişiklik veya iptal, olaydan önce etkinliği favori, takvim veya planına kaydeden kullanıcılara gider. Birden çok kaynağı olan kullanıcıya aynı değişiklik için tek bildirim oluştur. Olay tipine göre sonraki durum kontrol edilir ve iptal edilmiş ilan “yeni etkinlik” diye gönderilmez.
- Worker hazır işleri `FOR UPDATE SKIP LOCKED` ile alır. Uygulama içi bildirim ekleme ve olayı işlendi olarak işaretleme aynı kısa transaction'da yapılır. Hata sonrası yeni transaction'da deneme sayısı ve sonraki deneme zamanı yazılır. İşlenebilir olmayan olay hata durumunda tutulur. Tekillik anahtarı alıcı ve olay kimliğini içerir. İptal/erteleme bildiriminde alternatiflerin açılabileceği bağlantı gösterilir.
- Scheduler yaklaşan bilinen etkinlik ve son başvuru saatini kontrol eder. Örnek eşik 24 saat. Yalnız ileri tarihli, aktif ve ilgili takvim kayıtları hatırlatma alır. Hatırlatmanın anahtarı kullanıcı, etkinlik, tür ve hedef tarih içerir. Tarih değişirse güncel tarihten yeni hatırlatma üretilebilir. İptal veya eski saat için bekleyen hatırlatmalar gönderilmez. Kanal uygulama içidir.
- Admin toplam kullanıcı ve kurum, aktif etkinlik, en çok görüntülenen/favorilenen etkinlik, resmi başvuru bağlantısı tıklamaları, kategori ilgisi ve kurum kırılımını görür. Kurum paneli kendi ilanlarına ait değerleri görür. Kategori ilgisi, dönemdeki benzersizleştirilmiş detay görüntülemeleriyle ölçülür. Favori sayısı mevcut anlık kayıt sayısıdır ve dönem filtresinden ayrı etiketlenir.
- Gösterim, gerçekten görünür olan ilan kartı/ilan detayı için ölçülen etkileşimdir. Detay görüntüleme, detay ekranına girildiğinde ayrı sayılır. Tıklama, başvuru bağlantısındaki gerçek eylemdir. Uygun zaman penceresinde tekrarları event, oturum ve metrik türü üzerinden tekilleştir. Bir gösterimden gelen tıklama varsa aynı etkinliğin `exposure_id` değeriyle ilişkilendir. Gösterim-tıklama oranı, aynı gösterim kümesindeki tıklama alan benzersiz gösterimlerin toplam gösterime oranıdır. Payda 0 ise “—”. İlişkilendirilemeyen tıklamalar toplam tıklamaya girer. Filtre dönemi gösterimin zamanına uygulanır ve ilişkilendirme penceresi belgelenir. Ölçüm resmi başvuru veya kabul sonucu içermez.

## 9. UI/UX tasarımı ve navigasyon — bağlayıcı ister

Web sitesi modern, profesyonel, sade ve kullanıcı odaklı bir UI/UX anlayışıyla tasarlanmalıdır. Tüm özellikler ve butonlar tek bir sayfaya yığılmamalı; işlevlerine göre ayrı sayfalara, menülere ve alt bölümlere dağıtılmalıdır. Navigasyon, buton konumları, görsel hiyerarşi ve kullanıcı akışları profesyonel web uygulaması standartlarına uygun olmalıdır. Arayüz, sıradan ve şablon niteliğinde bir yapay zekâ tasarımı görünümünden uzak olmalıdır. Kodlama öncesinde sayfa yapıları, navigasyon mimarisi ve kullanıcı akışları planlanmalıdır.

### 9.1 Sayfa haritası (Ek A'daki 21 sayfa grubu)

| No | Sayfa / route | İçerik, ana aksiyon |
|---:|---|---|
| 1 | `/giris`, `/kayit` | Ayrı auth layout; giriş/kayıt |
| 2 | `/anket` | Aşamalı tercihler, ilerleme, kaydet |
| 3 | `/` | Şehir seçimi, arama, seçilmiş kategori ve etkinlikler, keşfe git |
| 4 | `/kesfet` | Katalog, arama, filtre/sort, sayfalama, liste/harita geçişi |
| 5 | `/oneriler` | Kişiselleştirilmiş sıralama, eşleşme açıklaması, uygunluk |
| 6 | `/etkinlik/:id` | Tarih, yer, kurum/rozet, ücret, koşul, belge, resmi başvuru, favori/takvim, alternatif, rapor menüsü |
| 7 | `/harita` | Pin ve liste eşleşmesi, filtre, konum izni veya şehir seçimi |
| 8 | `/favoriler` | Kaydedilen etkinlikler, filtre, kaldır |
| 9 | `/takvim` | Gün/hafta görünümü, çakışma uyarısı, etkinlik detay |
| 10 | `/bildirimler` | Tür ve okundu filtresi, detay bağlantısı |
| 11 | `/birlikte` | Grup oluştur, davet, onay, ortak öneri |
| 12 | `/planlayici`, `/planlar/:id` | Günlük/haftalık süre, bütçe, sonuç zaman çizelgesi, kaydet |
| 13 | `/gezi` | Şehir/süre/bütçe formu, rota, ziyaret noktaları, kaydet |
| 14 | `/etkinlik/:id/kontrol-listesi` | Belge checkbox, ilerleme, resmi başvuru bağlantısı |
| 15 | `/takipler` | Takip edilen kurumlar, kaldır; `/kurum/:id` kurum profili |
| 16 | `/gecmis` | Beyana dayalı katılım kayıtları, düzenle/kaldır |
| 17 | `/hedefler` | Hedef ekle/düzenle, ilgili öneriler |
| 18 | `/profil`, `/ayarlar` | Profil ve anket tercihlerini güncelle |
| 19 | `/kurum-paneli/*` | Ayrı panel: özet, etkinlik listesi/formu, koşullar, belgeler, istatistik |
| 20 | `/admin/*` | Ayrı panel: kullanıcılar, kurumlar, doğrulamalar, kategoriler, ilanlar, raporlar |
| 21 | `/admin/istatistik`, `/kurum-paneli/istatistik` | Rol kapsamına göre kartlar, grafikler, tarih filtresi |

### 9.2 Navigasyon

Vatandaş üst navigasyonu: Ana sayfa, Keşfet, Sana özel, Planla (açılır: birlikte etkinlik, aktivite planlayıcı, gezi), harita bağlantısı keşif içinde veya üst menüde. Favoriler, takvim, bildirimler hızlı erişim; profil menüsünde hedefler, takipler, geçmiş ve ayarlar. Mobilde sade alt navigasyon (Ana sayfa, Keşfet, Planla, Takvim, Profil) ve kalanları ilgili alt menüde. Kurum ve admin panelleri kendi sidebar/topbar düzenine sahip; vatandaş menüsüyle yığılmasın. Route guard rol ve üyelik kontrolü; yetkisiz ekran açık durum ve güvenli dönüş yolu.

### 9.3 Tasarım ve referans

- Kullanıcı bir taslak, tema, Figma dosyası veya başka bir görsel referans verdiğinde bileşenler ve yerleşim bu yönü izler. Referans gelene kadar sayfa yapısı, aksiyonlar ve responsive akışlar sade wireframe'lerle tanımlanır. Renkler, yazı tipleri, kart biçimleri ve animasyonlar tasarım token'ları ve bileşenlerden değiştirilebilir. Nihai görsel yön kullanıcı seçimine açıktır.
- Ana sayfada şehir seçimi ve birincil arama/keşif aksiyonu bulunur. Diğer işlevlere ilgili sayfa ve navigasyon üzerinden ulaşılır. Katalogda gerçek bilgi önceliği: etkinlik ismi, tarih, yer, ücret; skor ve uygunluk ikincil. Etkinlik detayında ana aksiyon resmi başvuru (varsa), takvim/favori ikincil. Planlayıcıda form, sonra sonuç ve kaydetme. Admin/kurumda veri tabloları ve istatistik; pazarlama hero bölümü yok.
- Tasarım sistemi: CSS custom property/tokens, tipografi, spacing, radius, renk, breakpoints; AppButton, FormField, EventCard, EventList, FilterPanel, EligibilityLabel, Calendar, MapPanel, EmptyState, ErrorState, Skeleton, Dialog, DataTable. Reusable bileşen, tutarlı hover/focus/disabled.
- 360/390, 768, 1280/1440 px test; yatay taşma yok; klavye ve screen-reader, etiketler, görünür focus, WCAG 2.2 AA kontrast hedefi, reduced-motion. Renk tek bilgi kanalı değil. Form doğrulama, loading, empty, offline/error, retry, başarı ve yetkisiz durumları. Türkçe metinler doğal; gerçek olmayan yorum, kullanıcı sayısı veya kurum logosu yok.
- Kodlamadan önce `docs/ui/SITEMAP.md`, `WIREFRAMES.md`, `USER_FLOWS.md`, `DESIGN_SYSTEM.md` oluştur. Wireframe'lerde desktop/mobil kritik sayfaların yerleşimi ve aksiyonları göster; tasarım referansı geldiyse onu kullan. İçerik ve görsel lisanslarını belgele.

### 9.4 Kullanıcı akışları

1. Misafir → şehir seç → keşfet → filtrele → detay → giriş gerektiren aksiyon → giriş → önceki hedefe dön.
2. Kayıt → tercih anketi (atlanırsa genel öneri) → kişisel öneri → uygunluk → alternatif veya resmi başvuru → belge kontrolü → takvim/favori.
3. Birlikte → grup → süreli davet → katılımcı onayı → ortak öneri → grup sahibi planı kaydeder → her katılımcı kendi takvimine ekleyebilir.
4. Planla/gezi → tarih, şehir, bütçe ve ulaşım → sonuç/uyarı → öğe düzenle ve yeniden doğrula → kaydet → takvim.
5. Kurum → yetkili giriş → ilan formu → koşul/belgeler → önizleme/yayın → SOAP → katalog → istatistik → değişiklik/iptal → bildirim.
6. Admin → kurum/üyelik doğrula → rozet → rapor incele → gerektiğinde ilan moderasyonu → istatistik.

## 10. Frontend bağımsızlığı ve sonradan değiştirilebilirlik — ayrı, zorunlu bölüm

Projenin frontend kısmı, backend ve veritabanından bağımsız, modüler ve bileşen tabanlı bir yapıda geliştirilmelidir. Kullanıcı arayüzü, butonlar, renkler, sayfa düzenleri, animasyonlar ve görsel bileşenler sonradan kolaylıkla değiştirilebilmelidir. Mevcut API sözleşmeleri ve işlevler korunduğu sürece tasarım değişiklikleri backend, veritabanı ve servis mimarisinde değişiklik gerektirmemelidir.

- Bağımsız `apps/web` paketi ve ayrı build/deploy. Ürün API'si için sürümlü REST sözleşmesi ve aynı-origin proxy kullanılır. Frontend paketi yalnız public REST sözleşmesine, web bileşenlerine ve genel istemci yapılandırmasına bağımlıdır.
- İş kuralları (uygunluk, bütçe, puan, yetki) backend/DB; frontend sadece gösterim, kullanıcı etkileşimi ve erken form doğrulama. Veri erişimini `api` ve feature composables/stores içinde tut, görsel bileşen içine HTTP/SQL koyma.
- Tasarım değişikliğinde `pages`, `layouts`, `components`, `styles`, `assets` ve navigasyon katmanı düzenlenebilir. API client, iş kuralları ve DB migration değişiklikleri sırf yeni görünüm için yapılmaz. Kayan şehir şeridi, butonların yerini değiştirme, yeni tema, mobil düzen, görsel kartlar veya animasyonlar mevcut veriyle yapılabilmeli. Tamamen yeni veri/işlev talep edilirse API değişikliği gerekebileceğini belirt.
- Frontend değişikliğinden önce ve sonra aynı sözleşme ve E2E akışlarını çalıştır. Örnek doğrulama, geçici bir dalda şehir seçicinin yerleşimini değiştirip aynı API ve veritabanı ile keşif akışını tekrar çalıştırmaktır. Bu doğrulama için iki arayüz sürümü teslim etmek gerekmez.
- Sonradan frontend çalışması ayrı commit/branch (`ui-redesign` vb.) olabilir; önceki işlevleri koru. Kullanıcının belirteceği tasarım referansı ve estetik seçimler henüz kesin değildir, bu plan görsel yönü kilitlemez.

## 11. Geliştirme aşamaları ve bağımlılıklar

Aşamalar geliştirme sırasını gösterir. Birinci kilometre taşında kullanıcı, katalog ve iki gerçek servis akışı çalışır (aşama 0–5). Ardından tüm seçili özellikler ve 21 sayfa grubu tamamlanır. Alt aşamaların kabulü, nihai 26 özellik kabulünden ayrıdır.

| Aşama | İçerik | Ön koşul ve tamamlanma ölçütü |
|---|---|---|
| 0 | İster analizi, 6 katman diyagramı, ERD, API taslakları, UI sayfa haritası/wireframe/akış, ADR | Başlangıç; 26 özellik + bütün rubrik maddeleri eşleştirilmiş |
| 1 | Repo, TS/workspaces, Compose, lint, test altyapısı, env ve healthchecks | 0; yalnız süreç/bağlantı ve health smoke testleri. Open-Meteo erişimi ve ORS anahtarı bağımlılığı erken kontrol edilir |
| 2 | PostgreSQL schema, migration, seed, constraint, index, 7 view/3 procedure/4 function, role/RLS | 1; sıfır DB'de migrate+seed, SQL pozitif/negatif testleri |
| 3 | Auth, rol ve profil, anket, katalog/referans verisi, arama, temel frontend | 2; F01–F03 ve F06 temel E2E, veri erişim izolasyonu. F06 uygunluk ve mesafe filtreleri sırasıyla 5 ve 7'de tamamlanır |
| 4 | Kurum SOAP oluşturma/düzenleme/yayın/iptal/arşiv/liste, admin yönetimi ve doğrulama, istatistik temeli | 3; F11/F12/E13, gerçek XML ve CALL kanıtı, kurumlar arası erişim reddi |
| 5 | gRPC uygunluk, öneri, alternatif, hedefler ve puanlama | 3–4; F04/F05/E01/E12, iki farklı profil ve unknown testi, gerçek protobuf RPC |
| 6 | Favori, resmi başvuru, takvim, belge listesi, takip, geçmiş, ilan raporu, outbox/worker | 4–5; F07/F08, F10 takvim ve bildirimlerin temel akışı, E08–E11/E14. Saat kontrolü çalışır. Ulaşım kontrolü 7 ve 9'da tamamlanır |
| 7 | Harita ve Open-Meteo/ORS entegrasyonları; mesafe, hava ve rota | 3 ve 5; F09/E05, canlı Open-Meteo ile öneri sonucu. ORS anahtarı hazırsa canlı rota, her durumda hata/belirsizlik akışı |
| 8 | Grup daveti/onayı ve ortak öneriler | 5–7; E02, grup gizliliği ve ortak uygunluk testleri |
| 9 | Günlük/haftalık ve gezi planı, bütçe, ulaşım ve zaman çakışması | 6–8; E03/E04/E06/E07, kaydet/düzenle ve bütçe doğrulama. ORS canlı rota kanıtı anahtara bağlıdır. Belirsizlik akışı ayrıca test edilir |
| 10 | İstatistikleri tamamla, tüm 21 sayfayı tasarım sistemine göre bitir, erişilebilirlik/mobil ve bağımsız frontend testi | 3–9; gerçek view raporu, tüm ekran durumları ve akışlar |
| 11 | Güvenlik, performans ölçümleri, tam entegrasyon/E2E, dokümantasyon, demo senaryosu, rubrik kanıt paketi | Tümü; §12 kabul matrisi, çalışan test sonuçları ve varsa doğrulanamayan maddeler |

Her aşama `docs/PROGRESS.md` içinde durum (todo/in-progress/done/blocked), tamamlanan iş, doğrulama komutu ve sonuçla izlenir. Tamamlanma, ilgili kabul kanıtına bağlıdır. Dış bağımlılık nedeniyle bekleyen adımları işaretle ve bağımsız aşamaları ilerlet. Frontend tasarım değişiklikleri §10 ile doğrulanır.

## 12. Kurulum, test ve nihai teslim

### 12.1 Kurulum


README aşağıdaki başlangıç sırasını gerçek repo komutlarıyla belgelemeli. Servislerin `compose.yaml` içindeki adları komutlarla aynı olmalı.

1. `.env.example` dosyasını `.env` olarak kopyala. Windows için `Copy-Item .env.example .env` kullanılabilir. Yerel sırları ve ORS anahtarı varsa onu ayarla.
2. `docker compose up -d --wait db` ile PostgreSQL'i hazırla.
3. `docker compose run --build --rm migrate` ile migration'ları uygula. Demo ortamında ardından `docker compose run --build --rm seed` çalıştır.
4. `docker compose up --build -d web api-gateway institution-soap recommendation-grpc notification-worker` ile çalışma servislerini başlat. `/health/ready` ve README'deki doğrulama komutlarıyla hazır oluşu kontrol et.

DB volume kalıcı ve healthcheck tanımlı olmalı. `db`, SOAP ve gRPC portları varsayılan olarak yalnız Compose içinde erişilir. Tarayıcı yerelde web portuna (örn. 5173) bağlanır ve `/api/v1` geliştirme proxy'si üzerinden gateway'e gider. Üretim statik build'i ve API yönlendirmesi ayrıca belgelenir. `.env.example` rol bazlı DB bağlantılarını, JWT/servis sırlarını, `ORS_API_KEY`, `WEATHER_BASE_URL`, `MAP_TILE_URL` ve public API taban ayarını gösterir. Demo test hesapları yalnız dev seed'de bulunur.

### 12.2 Demo verisi

İdempotent seed, örnek olarak Manisa, İzmir, İstanbul, Ankara ve ilçelerini içerir. Örnek ölçek 10 kategori, 8 demo kurum, 60 etkinlik, 20 ziyaret noktası, en az 5 vatandaş ve 2 kurum yetkilisi + 1 admin; farklı yaş/statü/bütçe/ilgi, ücretsiz/ücretli/unknown, açık/kapalı, upcoming/cancelled, başvuru şartları ve belge listesi, açılış saatleri, geçmiş, favori ve metrik. Seed, kurumlar arası erişim, eksik ilan koşulu, 18+ yaş sınırı, günlük/haftalık bütçe ve bitişik ama ulaşımı yetişmeyen iki etkinlik örneklerini içerir. Testler sabit saat ve sabit seed tarihi kullanır. Demo seed'i tek referans tarihle başlar ve tekrar çalıştırıldığında aynı kayıtları çoğaltmaz. Kurumlar ve ilanlar kurgusal/demodur; gerçek resmi link veya başvuru tarihi uydurma. Demo linki güvenli örnek alan adı veya doğrulanmış genel sayfa ve demo etiketi; gerçek başvuru vaadi yok. Türkiye geneli arayüz hedefi; ilk veri seti sınırlı ve açıkça belirtilir. Gerçek veri eklenince aynı schema ve kurum akışı kullanılabilir.

### 12.3 Test planı

| Test | Asgari kanıt |
|---|---|
| Unit | Puan normalizasyonu, bütçe/mesafe alternatifi, grup min/avg, günlük/haftalık toplam, bilinmeyen ulaşım ve bitişik zaman aralığı |
| SQL | Migration tekrar kurulumu, FK/UNIQUE/CHECK/NOT NULL ret, 7 view, 3 CALL, 4 fonksiyon, yaş sınırı ve eksik koşul, transaction rollback, runtime RLS ve maskeli erişim |
| REST | Giriş/refresh/logout, yenileme tekrarı, rol sınırı, katalog filtrelerinin sayfalama öncesi çalışması, CRUD ve 401/403/404/409/422 |
| SOAP | Gerçek SOAP ağı üzerinden oluşturma, yayın, güncelleme, iptal, arşiv ve liste. WSDL, XML fault, kurum sınırı ve servis kesintisi |
| gRPC | Gerçek ağ RPC, öneri, uygunluk, grup, plan, conflict, deadline/error mapping |
| Harici API | Canlı Open-Meteo yanıtının öneri sırasına etkisi, anahtar sağlandığında canlı ORS mesafe/süre/çizgi, ayrıca timeout ve bilinmeyen değer testleri |
| Bildirim ve istatistik | Yeniden işlenen outbox olayında tek bildirim, iptalde eski hatırlatma yok, gerçek gösterim ve tıklama, sıfır payda ve iki kurumun ayrımı |
| E2E | §9.4 akışları, favori/takvim, kontrol listesi, bildirim, kurum ve admin, mobil ve desktop |
| Güvenlik | Yatay/dikey yetki yükseltme, farklı kurum, token/scope, injection, hassas veri maskeleme, grup onayı |
| Performans | 10k etkinlik seed'i ile gerçek EXPLAIN ANALYZE; ölçüm ve planlar, sorgu/pagination |
| UI değişikliği | Yalnız frontend değiştirerek örnek redesign, aynı iş akışları ve API sözleşmesi testleri |

### 12.4 Teslim dosyaları ve demo sırası

- Çalışan repo, lockfile, README, Compose, migrations/seeds, `.env.example`.
- `docs/ARCHITECTURE.md` (altı katman, deployment ve sequence diyagramı), `ERD.md`, `DATABASE.md` (normalizasyon, tablolar, constraint, view, procedure, function, yetki), `PERFORMANCE.md`, `API.md`, `SECURITY.md`, `DECISIONS.md`, `PROGRESS.md`, `docs/ui/*`.
- `packages/contracts` altında OpenAPI, WSDL, proto; Swagger UI. `docs/evidence/` içinde gerçek test çıktıları, SQL sorgu planı, maskeli erişim, SOAP XML ve gRPC çağrı çıktısı, gerçek hava API örneği, UI ekran görüntüleri (kişisel/gizli veri yok).
- `docs/REQUIREMENTS_TRACEABILITY.md`: §1 ve §3'teki her ID/ister → uygulama yolu → test adı → kanıt → done/blocked. `docs/DEMO.md`: kullanıcı anketi → öneri/uygunluk → alternatif → birlikte → hava/harita → plan/takvim → belge/resmi bağlantı → kurum güncelleme/iptal ve bildirim → admin istatistik → SQL nesneleri/roller/performans → mimari protokol kanıtları.
- Nihai kabul: 12 temel ve 14 ek özellik gerçek akışta çalışır, 21 sayfa grubu işlevseldir, PostgreSQL ölçütleri testle kanıtlanır. SOAP ve gRPC ayrı süreçlere ağ üzerinden ulaşır. En az bir canlı harici API uygulama sonucuna yansır. Frontend mobil/masaüstünde çalışır ve sözleşme korunarak bağımsız değiştirilebilir. ORS anahtarı yoksa gezi asistanının canlı rota kısmı beklemede kaydedilir. Open-Meteo'nun çalışması harici API ders maddesini karşılar, gezi rotası için canlı ORS kanıtı ayrıca gerekir.

## 13. Açık kararlar ve kaynaklar

| Konu | Karar ve doğrulama |
|---|---|
| Dersin altı katman şeması | Paylaşılan sohbetteki özet altı katman şartını doğruluyor. §2.1'deki sınıflandırma proje tasarımı. Hocanın referans şeması temin edilirse eşleştirme kontrol edilir |
| ProgrammableWeb | Eski dizin kapanmış. Öğretim elemanı ayrı bir kaynak koşulu koyduysa tam yönergeyle teyit edilir |
| PostgreSQL | Plan 17 ana sürümünü esas alır. Kurulumda güncel bakım sürümü sabitlenir |
| UI referansı | Sayfa yapısı ve kullanıcı akışları bağlayıcı. Nihai görsel yön kullanıcı referansıyla şekillenir |
| Kurum verisi | Manuel kurum yönetimi ve açıkça etiketlenmiş demo verisi esas. Canlı etkinlik kaynağı seçilmedi |
| Hava ve rota | Open-Meteo harici API ders kanıtı olarak seçildi. ORS için bir anahtar ve canlı gezi testi gerekiyor. Sağlayıcı planlarının kota ve koşulları kurulumda kontrol edilir |
| Ürün uygulama kararları | Kural tabanlı öneri, kişi başı günlük/haftalık bütçe, uygulama içi bildirim ve grup sahibinin ortak planı düzenlemesi |
| Altyapı | Yerel Compose hedefi. Hosting ve canlı domain seçilmedi |

Kaynaklar

- Kullanıcının PostgreSQL rubriği, SOA özeti, ön yüz isterleri ve seçilen teknoloji seti. [Paylaşılan proje sohbeti](https://chatgpt.com/share/6b1ef9bc-5158-83eb-bbfa-b27e9ed50f22)
- PostgreSQL 17 izinleri, view davranışı ve prosedürler. [RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) · [CREATE VIEW](https://www.postgresql.org/docs/17/sql-createview.html) · [CREATE PROCEDURE](https://www.postgresql.org/docs/17/sql-createprocedure.html)
- Hava alan adları, tahmin ve kullanım koşulları. [Open-Meteo Forecast API](https://open-meteo.com/en/docs) · [Kullanım planları](https://open-meteo.com/en/pricing)
- Rota uçları ve matris kısıtları. [OpenRouteService teknik dokümanı](https://giscience.github.io/openrouteservice/hosted-api-restrictions) · [API Playground](https://playground.heigit.org/)
- Harita döşemesi kullanımı ve atıf. [OSMF Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) · [Leaflet](https://leafletjs.com/)
- Protokol ve frontend araçları. [Vue](https://vuejs.org/) · [Express](https://expressjs.com/) · [gRPC Node](https://grpc.io/docs/languages/node/) · [node-soap](https://github.com/vpulim/node-soap)
- Eski API dizininin kapanışına ilişkin bilgi. [ProgrammableWeb kapanış haberi](https://apievangelist.com/2022/10/15/programmableweb-is-shutting-down/)

---

# Ek A — Kullanıcının orijinal fonksiyonel proje konusu (değiştirilmeden)

# SANA UYGUN – Kişiselleştirilmiş Akıllı Şehir Etkinlik ve Fırsat Platformu

## 1. Projenin Konusu

Sana Uygun, vatandaşların yaşadıkları şehirdeki etkinlikleri, eğitimleri, kursları, sosyal faaliyetleri ve çeşitli fırsatları tek bir platform üzerinden keşfetmelerini sağlayan kişiselleştirilmiş bir şehir yaşamı rehberidir.

Belediyeler, üniversiteler, halk eğitim merkezleri, gençlik merkezleri, kamu kurumları ve çeşitli kuruluşlar tarafından düzenlenen etkinlikler ortak bir platformda toplanacaktır.

Sistem, kullanıcıların kişisel tercihlerini, yaşını, konumunu, ilgi alanlarını, bütçesini, boş zamanlarını ve hedeflerini dikkate alarak uygun fırsatları belirleyecek ve kişiselleştirilmiş öneriler sunacaktır.

Platform yalnızca etkinlik listeleyen bir uygulama olmayacak; kullanıcıların etkinliklere uygunluğunu değerlendiren, alternatifler sunan, bireysel ve ortak etkinlik planları oluşturan kapsamlı bir şehir yaşamı rehberi olacaktır.

**Proje sloganı:** Doğru fırsat, doğru kişiye, doğru zamanda.

## 2. Projenin Amaçları

- Farklı kaynaklarda bulunan etkinlikleri tek platformda toplamak.
- Vatandaşların şehirlerindeki fırsatlardan haberdar olmasını sağlamak.
- Kullanıcılara kişiselleştirilmiş etkinlik önerileri sunmak.
- Başvuru şartlarına uygun olmayan etkinlikleri önceden belirlemek.
- Eğitim, kültür, sanat ve sosyal faaliyetlere katılımı artırmak.
- Kullanıcıların zamanlarını ve bütçelerini daha verimli kullanmalarını sağlamak.
- Arkadaşların, çiftlerin ve ailelerin birlikte etkinlik planlamasını kolaylaştırmak.
- Kurumların etkinliklerini doğru hedef kitleye ulaştırmasını sağlamak.

## 3. Kullanıcı Rolleri

### 3.1. Vatandaş

- Hesap oluşturabilir ve profilini düzenleyebilir.
- Kişisel tercihlerini belirleyebilir.
- Etkinlikleri keşfedebilir ve filtreleyebilir.
- Kişiselleştirilmiş öneriler alabilir.
- Başvuru uygunluğunu kontrol edebilir.
- Bireysel veya ortak etkinlik planları oluşturabilir.
- Favorilerini, takvimini ve katılım geçmişini yönetebilir.
- Kurumları takip edebilir.
- Hatalı ilanları bildirebilir.

### 3.2. Kurum Yetkilisi

- Kurumuna ait etkinlikleri oluşturabilir, düzenleyebilir ve kaldırabilir.
- Etkinliklerin tarihini, konumunu, ücretini ve kontenjanını belirleyebilir.
- Katılım koşullarını ve gerekli başvuru belgelerini tanımlayabilir.
- Etkinlik iptallerini ve değişikliklerini duyurabilir.
- Etkinliklere ait gösterim ve başvuru bağlantısı tıklama istatistiklerini inceleyebilir.

### 3.3. Sistem Yöneticisi (Admin)

- Kullanıcıları ve kurumları yönetebilir.
- Kurumları doğrulayabilir.
- Etkinlikleri ve kategorileri yönetebilir.
- Hatalı ilan bildirimlerini inceleyebilir.
- Güvenilir kurum rozeti verebilir.
- Sistem genelindeki istatistikleri inceleyebilir.

## 4. Etkinlik ve Fırsat Kategorileri

| Kategori | Örnek içerikler |
|---|---|
| Eğitim ve kurslar | Yazılım, yabancı dil, mesleki eğitim |
| Kültür ve sanat | Tiyatro, konser, sinema, sergi |
| Spor | Turnuvalar, spor eğitimleri, yürüyüşler |
| Gençlik kampları | Yaz kampları, gençlik etkinlikleri |
| Kariyer ve sertifika programları | Seminerler, kariyer günleri, sertifikalı eğitimler |
| Gönüllülük ve sosyal sorumluluk | Çevre temizliği, fidan dikimi, yardım faaliyetleri |
| Aile ve çocuk | Çocuk atölyeleri, aile etkinlikleri |
| Gezi ve turizm | Müzeler, tarihi yerler, doğa gezileri |
| Bilim ve teknoloji | Hackathon, robotik, teknoloji fuarları |
| Sosyal fırsatlar | Belediye hizmetleri, ücretsiz sosyal faaliyetler |

## 5. Temel Fonksiyonel Özellikler

### 5.1. Kayıt, Giriş ve Kullanıcı Profili

Kullanıcılar hesap oluşturabilecek, giriş yapabilecek ve kişisel bilgilerini yönetebilecektir. Kullanıcının tercihleri profilinde saklanacak ve öneriler bu tercihlere göre güncellenecektir.

### 5.2. Kişiselleştirme Anketi

Kullanıcı ilk girişinde kısa bir kişiselleştirme anketi dolduracaktır.

Ankette aşağıdaki bilgiler alınacaktır:

- Yaş aralığı
- Şehir ve ilçe
- Öğrenci, çalışan, emekli gibi statü bilgileri
- Eğitim seviyesi
- İlgi alanları
- Etkinlik kategorisi tercihleri
- Bütçe
- Uygun günler ve saatler
- Mesafe tercihleri
- Erişilebilirlik ihtiyaçları (isteğe bağlı)
- Kişisel hedefler

Kullanıcı bu bilgileri daha sonra değiştirebilecektir.

### 5.3. Etkinlik ve Kurs Kataloğu

Platformdaki bütün etkinlikler ortak bir katalogda gösterilecektir.

Her etkinlik için aşağıdaki bilgiler bulunacaktır:

- Etkinlik adı ve açıklaması
- Düzenleyen kurum
- Etkinlik kategorisi
- Başlangıç ve bitiş tarihi
- Konum
- Katılım ücreti
- Yaş sınırı
- Kontenjan bilgisi
- Katılım koşulları
- Gerekli belgeler
- Başvuru bitiş tarihi
- Resmi başvuru bağlantısı
- Açık veya kapalı alan bilgisi
- Erişilebilirlik bilgisi
- Etkinlik durumu
- Son güncelleme tarihi

Kurum tarafından sağlanmayan bilgiler bilinmiyor olarak gösterilecektir.

### 5.4. Kişiye Özel Etkinlik Önerileri

Her kullanıcıya kendi tercihlerine göre farklı etkinlikler önerilecektir.

Öneriler oluşturulurken kullanıcının ilgi alanları, yaşı, bütçesi, konumu, boş zamanları, kişisel hedefleri ve etkinlik tercihleri değerlendirilecektir.

Etkinlikler kişisel eşleşme puanına göre sıralanacak ve kullanıcıya neden önerildikleri açıklanacaktır.

### 5.5. Başvuru Uygunluk Kontrolü

Sistem, kullanıcının etkinliğin katılım koşullarını karşılayıp karşılamadığını değerlendirecektir.

Uygunluk durumları:

- **Uygun:** Bilinen katılım şartları karşılanmaktadır.
- **Uygun değil:** Bir veya daha fazla şart karşılanmamaktadır.
- **Kontrol gerekli:** Kesin değerlendirme için yeterli bilgi bulunmamaktadır.

Uygun olmama nedenleri kullanıcıya açıkça gösterilecektir. Kesin başvuru ve kabul kararı ilgili kuruma ait olacaktır.

### 5.6. Arama ve Filtreleme

Kullanıcılar etkinlikleri kategori, şehir, ilçe, tarih, saat, ücret, mesafe, uygunluk durumu ve diğer etkinlik özelliklerine göre filtreleyebilecektir.

Ayrıca etkinlik veya kurum adına göre arama yapabilecektir.

### 5.7. Resmi Başvuru Sayfasına Yönlendirme

Kullanıcılar etkinlik detaylarında bulunan başvuru butonuyla ilgili kurumun resmi başvuru sayfasına yönlendirilecektir.

Platform doğrudan resmi başvuru almayacak ve başvuru kabul işlemlerini gerçekleştirmeyecektir.

### 5.8. Favoriler

Kullanıcılar ilgilendikleri etkinlikleri favorilerine ekleyebilecek, kaydedilen etkinlikleri daha sonra inceleyebilecek veya favorilerinden kaldırabilecektir.

### 5.9. Harita Üzerinden Etkinlik Keşfetme

Etkinlikler harita üzerinde konumlarına göre gösterilecektir. Kullanıcılar yakın çevrelerindeki etkinlikleri keşfedebilecek ve mesafelerini inceleyebilecektir.

### 5.10. Takvim ve Bildirimler

Kullanıcılar ilgilendikleri etkinlikleri kişisel takvimlerine ekleyebilecektir.

Aşağıdaki durumlarda bildirim alabileceklerdir:

- Başvuru bitiş tarihinin yaklaşması
- Etkinlik tarihinin yaklaşması
- Kaydedilen etkinliğin iptal edilmesi
- Etkinlik tarihi veya konumunun değişmesi
- Takip edilen kurumun yeni etkinlik yayınlaması

### 5.11. Kurum Yönetim Paneli

Kurumlar kendilerine ait etkinlikleri yönetebilecek, başvuru koşullarını belirleyebilecek ve güncel bilgileri vatandaşlara ulaştırabilecektir.

Kurum yetkilileri yalnızca kendi kurumlarına ait içerikleri yönetebilecektir.

### 5.12. Admin Paneli ve İstatistikler

Sistem yöneticisi platformun genel yönetimini gerçekleştirebilecektir.

Raporlama kapsamında aşağıdaki bilgiler gösterilecektir:

- Toplam kullanıcı sayısı
- Toplam kurum sayısı
- Aktif etkinlik sayısı
- En çok görüntülenen etkinlikler
- En çok favorilere eklenen etkinlikler
- Başvuru bağlantısı tıklama sayıları
- En çok ilgi gören kategoriler
- Kurum bazlı etkinlik istatistikleri
- Etkinlik gösterim ve tıklama oranları

Başvuru bağlantısına tıklanması, başvurunun tamamlandığı veya kullanıcının kabul edildiği anlamına gelmeyecektir.

## 6. Ekstra ve Özgün Fonksiyonel Özellikler

### 6.1. Alternatif Etkinlik Önerileri

Kullanıcı bir etkinliğe yaş, bütçe, konum veya katılım koşulları nedeniyle uygun olmadığında sistem benzer ve uygun etkinlikler önerecektir.

Örneğin 18 yaş sınırı bulunan bir yazılım kampına katılamayan 16 yaşındaki kullanıcıya kendi yaş grubuna uygun kodlama atölyeleri gösterilecektir.

### 6.2. Birlikte Etkinlik Bulma

Kullanıcılar arkadaşları, sevgilileri veya aile üyeleriyle ortak etkinlik önerileri alabilecektir.

Sistem katılımcıların ortak ilgi alanlarını, bütçelerini, boş zamanlarını, konum tercihlerini ve katılım uygunluklarını değerlendirerek herkese uygun etkinlikler belirleyecektir.

Kişisel bilgiler diğer katılımcılarla izinsiz paylaşılmayacaktır.

### 6.3. Kişisel Günlük ve Haftalık Etkinlik Planı

Kullanıcılar belirli bir gün veya hafta için kişiselleştirilmiş etkinlik programı oluşturabilecektir.

Plan oluşturulurken etkinlik saatleri, mesafeler, ulaşım süreleri, bütçe, ilgi alanları ve katılım koşulları dikkate alınacaktır.

Örneğin kullanıcıya sabah bir eğitim atölyesi, öğleden sonra müze gezisi ve akşam tiyatro etkinliğinden oluşan bir program hazırlanabilecektir.

### 6.4. Gezi Asistanı

Kullanıcılar gezmek istedikleri şehir, gezi süresi, bütçe ve ilgi alanlarına göre kişiselleştirilmiş gezi rotaları oluşturabilecektir.

Gezi planlarında tarihi yerler, müzeler, doğal alanlar, kültürel etkinlikler ve şehirde ziyaret edilebilecek noktalar yer alacaktır.

Rotalar mekânların açık olduğu saatler, mesafeler, hava koşulları ve tahmini maliyetler dikkate alınarak oluşturulacaktır.

### 6.5. Hava Durumuna Göre Etkinlik Önerileri

Hava koşulları değerlendirilerek kullanıcılara açık veya kapalı alan etkinlikleri önerilecektir.

Örneğin yağmurlu bir günde açık hava etkinlikleri yerine tiyatro, sinema, müze veya kapalı alan atölyeleri önerilebilecektir.

### 6.6. Bütçeye Göre Aktivite Planlama

Kullanıcı belirli bir günlük veya haftalık bütçe tanımlayabilecektir.

Sistem, toplam etkinlik ücretleri belirtilen bütçeyi aşmayacak şekilde aktivite planı oluşturacaktır. Ulaşım gibi maliyetler biliniyorsa plana dahil edilecek, bilinmiyorsa ayrıca belirtilecektir.

Ücretsiz etkinlikler öncelikli olarak tercih edilebilecektir.

### 6.7. Zaman Çakışması Kontrolü

Kullanıcının takvimindeki etkinliklerin tarih ve saatleri karşılaştırılacaktır.

İki etkinliğin aynı zamana denk gelmesi veya etkinlikler arasında yeterli ulaşım süresi bulunmaması durumunda kullanıcı uyarılacaktır.

### 6.8. Başvuru Belgeleri Kontrol Listesi

Etkinliğe başvuru için gerekli belgeler ve şartlar kontrol listesi şeklinde gösterilecektir.

Kullanıcı hazırladığı belgeleri işaretleyerek başvuru öncesindeki hazırlık durumunu takip edebilecektir.

Belgelerin kendisinin platforma yüklenmesi gerekmeyecektir.

### 6.9. Etkinlik İptal ve Değişiklik Bildirimleri

Bir etkinliğin iptal edilmesi, ertelenmesi, tarihinin veya konumunun değiştirilmesi durumunda ilgili etkinliği kaydetmiş kullanıcılara bildirim gönderilecektir.

Gerektiğinde alternatif etkinlikler önerilecektir.

### 6.10. Kurum Takip Etme

Kullanıcılar ilgilendikleri belediyeleri, üniversiteleri, eğitim merkezlerini ve diğer kurumları takip edebilecektir.

Takip edilen kurumların yeni yayınladığı etkinliklerden haberdar olunabilecektir.

### 6.11. Katılım Geçmişi

Kullanıcılar katıldıkları etkinlikleri kişisel geçmişlerinde saklayabilecektir.

Geçmiş etkinlikler kategori, tarih ve kurum bilgileriyle görüntülenebilecektir. Bu bilgiler sonraki etkinlik önerilerinin kişiselleştirilmesinde kullanılabilecektir.

Katılım bilgisi kullanıcı beyanına dayanacaktır.

### 6.12. Kişisel Hedeflere Göre Fırsat Önerme

Kullanıcılar gerçekleştirmek istedikleri kişisel hedefleri belirleyebilecektir.

Örnek hedefler:

- İngilizce öğrenmek
- Yazılım alanında gelişmek
- Düzenli spor yapmak
- Sosyal çevresini genişletmek
- Mesleki becerilerini geliştirmek
- Kültürel etkinliklere daha fazla katılmak
- Yaşadığı şehri keşfetmek

Sistem bu hedeflerle ilişkili güncel etkinlikleri, eğitimleri ve fırsatları öncelikli olarak önerecektir.

### 6.13. Güvenilir Kurum Rozeti

Sistem yöneticisi tarafından doğrulanan kurumlara güvenilir kurum rozeti verilecektir.

Kullanıcılar etkinliğin hangi kurum tarafından yayınlandığını ve kurumun doğrulanma durumunu görebilecektir.

### 6.14. Hatalı İlan Bildirme

Kullanıcılar yanlış tarih, hatalı konum, geçersiz başvuru bağlantısı, güncel olmayan bilgiler veya yanıltıcı açıklamalar içeren etkinlikleri bildirebilecektir.

Bildirimler sistem yöneticisi tarafından incelenecek ve gerekli düzenlemeler yapılacaktır.

## 7. Uygulama Sayfaları

1. Giriş ve kayıt
2. Kişiselleştirme anketi
3. Ana sayfa
4. Keşfet
5. Kişiye özel öneriler
6. Etkinlik detayları
7. Harita
8. Favoriler
9. Takvimim
10. Bildirimler
11. Birlikte etkinlik bul
12. Günlük ve haftalık etkinlik planlayıcısı
13. Gezi asistanı
14. Başvuru kontrol listesi
15. Takip edilen kurumlar
16. Katılım geçmişi
17. Kişisel hedefler
18. Profil ve ayarlar
19. Kurum yönetim paneli
20. Admin paneli
21. İstatistik ve raporlama

## 8. Örnek Kullanıcı Senaryosu

Ahmet, 21 yaşında bir üniversite öğrencisidir. Yazılım, sinema, tarih ve doğa gezileriyle ilgilenmektedir. Hafta sonları boş zamanı bulunmakta ve etkinlikler için 500 TL bütçe ayırmaktadır.

Ahmet uygulamaya kayıt olur ve kişiselleştirme anketini doldurur.

Sistem Ahmet'e yakın çevresindeki ücretsiz Python eğitimini, belediye tiyatrosunu ve doğa yürüyüşünü önerir.

Ahmet yaş sınırı nedeniyle katılamadığı bir etkinliği inceler. Sistem uygun olmama nedenini açıklar ve benzer bir etkinlik önerir.

Daha sonra Ahmet, sevgilisiyle birlikte etkinlik bulmak ister. Sistem iki kullanıcının ortak ilgi alanlarını, uygun zamanlarını ve bütçelerini değerlendirerek ortak etkinlikler sunar.

Kullanıcılar hafta sonu için günlük bir aktivite planı oluşturur. Sistem etkinlik saatlerini, bütçeyi, mesafeleri ve hava durumunu kontrol eder.

Seçilen etkinlikler takvime eklenir. Başvuru gerektiren etkinlikler için gerekli belgeler gösterilir ve kullanıcılar resmi başvuru sayfalarına yönlendirilir.

Etkinliklerde herhangi bir değişiklik olması durumunda kullanıcılar bilgilendirilir. Katıldıkları etkinlikleri daha sonra kişisel geçmişlerine ekleyebilirler.

## 9. Projenin Özgünlüğü

Sana Uygun'un klasik etkinlik platformlarından farklılaşmasını sağlayacak temel özellikleri şunlardır:

- Başvuru öncesinde kişisel uygunluk değerlendirmesi
- Uygun olmayan etkinliklere alternatif fırsatlar sunulması
- Kişiselleştirilmiş etkinlik sıralaması
- Birden fazla kullanıcıya ortak etkinlik önerilmesi
- Bütçe, zaman, mesafe ve hava durumuna göre plan oluşturulması
- Kişiselleştirilmiş gezi rotalarının hazırlanması
- Kullanıcının kişisel hedeflerine yönelik fırsatlar sunulması
- Kamusal ve ücretsiz fırsatların keşfedilmesinin kolaylaştırılması
- Vatandaşlar ile etkinlik düzenleyen kurumların ortak bir platformda buluşturulması

Bu özellikler sayesinde proje yalnızca bir etkinlik arama platformu değil, kişiselleştirilmiş bir şehir yaşamı ve karar destek sistemi olacaktır.

## 10. Akıllı Şehir Kapsamındaki Yeri

Proje aşağıdaki akıllı şehir çalışma alanlarını desteklemektedir:

**Civic Engagement and Participation (Vatandaş Katılımı):** Vatandaşların şehirdeki sosyal ve kamusal etkinliklere katılımını artırmayı hedefler.

**Education and Life-long Learning (Eğitim ve Yaşam Boyu Öğrenme):** Her yaş grubuna uygun eğitim ve gelişim fırsatlarının keşfedilmesini kolaylaştırır.

**Inclusive Societies (Kapsayıcı Toplumlar):** Farklı yaş, bütçe ve erişilebilirlik ihtiyaçlarına sahip bireylerin fırsatlara erişimini destekler.

**Urban Environment (Kentsel Çevre):** Konum, mesafe ve hava koşullarına göre şehirdeki aktivitelerin planlanmasını sağlar.

## 11. Proje Kapsamı ve Sınırları

Platform doğrudan resmi başvuru, ödeme veya bilet satışı gerçekleştirmeyecektir. Bu işlemler ilgili kurumların resmi platformlarında yapılacaktır.

Gerçek kurum entegrasyonlarının veya güncel etkinlik verilerinin bulunmadığı durumlarda örnek etkinlik verileri kullanılabilecektir.

Projede yukarıda belirlenen temel ve ekstra fonksiyonel özellikler esas alınacaktır.

Daha önce belirlenen teknik mimari, ders gereksinimleri ve değerlendirme kriterleri korunarak proje planı bu fonksiyonel kapsam doğrultusunda hazırlanmalıdır. Özelliklerin geliştirme öncelikleri, birbirlerine olan bağımlılıkları ve uygulama aşamaları belirlenmelidir.