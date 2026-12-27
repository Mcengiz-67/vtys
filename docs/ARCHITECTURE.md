# Mimari

## YZM 3219 ders modeli

Doç. Dr. Müge Özçevik'in *YZM 3219 Servis Odaklı Mimari, Hafta 4* ders notunda üstten alta şema PDF sayfa 24'te, katman açıklamaları sayfa 25–30'da yer alır. Teslimde ders katmanları aşağıdaki ad ve sırayla gösterilir. Teknik paket ayrımı, bir katmanın birden çok bileşen tarafından karşılanabildiği uygulama görünümüdür.

| Ders katmanı | SANA UYGUN karşılığı | Kod ve doğrulama |
|---|---|---|
| 1 · İşletme alanı | Akıllı şehir etkinlik ve fırsatları. Vatandaş keşfi ve planlama, kurum ilan yönetimi, platform denetimi. | Plan Ek A’daki 26 özellik ve üç aktör. [İster matrisi](REQUIREMENTS_TRACEABILITY.md) |
| 2 · İş prosesi | Kurum ilanını yayımlama ve bildirme. Vatandaşa öneri üretme, ortak plan kurma ve planı kaydetme. | `apps/api-gateway/src/institutions.ts`, `recommendations.ts`, `groups.ts`, `plans.ts` ve `services/notification-worker/src/index.ts`. Aşağıdaki sıra diyagramları. |
| 3 · İş hizmeti | İlan yayımlama ve iptal, öneri ve uygunluk değerlendirmesi, grup önerisi ve plan oluşturma. | `packages/contracts/institution.wsdl`, `recommendation.proto` ve `openapi.yaml`. [SOAP kanıtı](evidence/soap-response.xml) · [gRPC kanıtı](evidence/grpc-response.json) |
| 4 · Altyapı hizmetleri | Protokol aracılığı, kimlik ve yetki, işlem ve olay yönetimi, erişim, izleme ve kullanıcı etkileşimi. | Express gateway ve `/health`, imzalı aktör bağlamı, PostgreSQL işlem sarmalayıcısı, outbox işçisi, hava ve rota adaptörleri, Vue ve Leaflet etkileşimleri. |
| 5 · Bileşen gerçekleme | İş hizmetlerini uygulayan bağımsız kurum ve öneri süreçleri ile veri erişim ve alan bileşenleri. | `services/institution-soap/src`, `services/recommendation-grpc/src`, `packages/domain/src`, `packages/data-access/src` ve `packages/integrations/src`. |
| 6 · Operasyonel sistemler | PostgreSQL ve ağ üzerinden kullanılan dış sağlayıcılar. | PostgreSQL 17 migration’ları, Open-Meteo, OpenStreetMap ve OpenRouteService. [Veri kanıtı](evidence/sql.txt) · [Entegrasyon kanıtı](evidence/integration.txt) |

~~~mermaid
flowchart TD
  Domain[1 İşletme alanı: şehir fırsatları] --> Processes[2 İş prosesleri: yayınla, öner, planla]
  Processes --> BusinessServices[3 İş hizmetleri: ilan, uygunluk, plan ve grup]
  BusinessServices --> Infrastructure[4 Altyapı hizmetleri: erişim, kimlik, ağ ve işlem]
  Infrastructure --> Realizations[5 Bileşen gerçekleme: kurum servisi, öneri servisi ve adaptörler]
  Realizations --> Operational[6 Operasyonel sistemler: PostgreSQL ve dış sağlayıcılar]
~~~

## Teknik uygulama görünümü

Proje planının §2.1’inde teknik katmanlar veriden sunuma doğru numaralandırılmıştır. Örneğin planın 4 numaralı iş süreçleri dersin 2 numaralı katmanına, planın 1 numaralı veri katmanı dersin 6 numaralı katmanına karşılık gelir. Sunum, ders görünümünde altyapının etkileşim hizmetlerinde yer alır. Aşağıdaki tablo teknik paketlerin çalışma sınırlarını gösterir.

| Katman | Sorumluluk | Birincil konum |
|---|---|---|
| 6 · Sunum | Türkçe web, navigasyon, arayüz durumu, harita | apps/web |
| 5 · API ve erişim | REST, doğrulama, oturum, hata ve yetki eşlemesi | apps/api-gateway |
| 4 · İş süreçleri | Protokol çağrılarını ve kullanıcı işlemlerini orkestre etme | Gateway kullanım senaryoları |
| 3 · Servis | Kurumsal ilan yaşam döngüsü, öneri ve plan hesaplama, katalog ve hesap | SOAP, gRPC ve gateway servis modülleri |
| 2 · Veri ve entegrasyon | Sorgular, bağlantı havuzları, hava ve rota adaptörleri | packages/data-access, packages/integrations |
| 1 · Veri | İlişkisel model, roller, görünüm ve yordamlar | PostgreSQL 17 |

~~~mermaid
flowchart TD
  Browser[Vue uygulaması] -->|Aynı origin REST JSON| Gateway[Express gateway]
  Gateway --> Cases[Kullanım senaryoları]
  Cases -->|HTTP SOAP 1.1 XML| Soap[Kurum SOAP süreci]
  Cases -->|HTTP/2 Protobuf| Grpc[Öneri gRPC süreci]
  Cases --> Core[Hesap, katalog ve takvim]
  Soap -->|db_institution| Repos[Veri erişimi]
  Grpc -->|db_recommendation| Repos
  Core -->|db_gateway ve db_report_reader| Repos
  Worker[Bildirim işçisi] -->|db_worker| Repos
  Repos --> DB[(PostgreSQL)]
  Grpc --> Providers[Hava ve rota adaptörleri]
  Providers --> Meteo[Open-Meteo]
  Providers --> ORS[OpenRouteService]
  Browser --> Tiles[Harita döşemeleri]
~~~

Compose ağında web tek yayınlanan servistir. Gateway, SOAP, gRPC ve bildirim işçisi ayrı süreçlerdir. Migration ve seed geçici görevlerdir. Uygulama bağlantıları rollerine göre ayrılır. Geliştirici doğrulaması için aynı süreçler localhost üzerinde başlatılabilir.

~~~mermaid
sequenceDiagram
  actor U as Kurum yetkilisi
  participant G as Gateway
  participant S as InstitutionEventService
  participant P as PostgreSQL
  participant W as Worker
  U->>G: POST yayınla + expectedVersion
  G->>S: İmzalı aktör bağlamı ve SOAP PublishEvent
  S->>P: BEGIN + aktör bağlamı + CALL sp_update_event
  P-->>S: İlan sürümü ve outbox birlikte commit
  S-->>G: SOAP XML yanıtı
  G-->>U: JSON ilan
  W->>P: SKIP LOCKED, bildirim ve işaretleme
~~~

~~~mermaid
sequenceDiagram
  actor U as Vatandaş
  participant G as Gateway
  participant R as RecommendationPlanningService
  participant P as PostgreSQL
  participant H as Hava sağlayıcısı
  U->>G: GET öneriler
  G->>R: GetRecommendations ve imzalı metadata
  R->>P: Adaylar, profil ve fn_event_eligibility
  R->>H: Anonim aday koordinatlarında tahmin
  R-->>G: Protobuf puan, gerekçeler, uygunluk
  G-->>U: JSON öneriler
~~~
