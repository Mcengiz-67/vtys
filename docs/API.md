# API sözleşme taslağı

JSON tabanı /api/v1. UUID kaynak anahtarları, ISO 8601 anlar, İstanbul yerel tarihleri ve tam sayı kuruş kullanılır. Null bilgi eksikliğidir. Liste zarfı items, page, pageSize, total alanlarını içerir. Varsayılan sayfa 1, varsayılan boyut 20, üst sınır 100. Kararlı sıralama eşitlikte id ile devam eder. Hata zarfı code, message, details ve requestId taşır. 401 oturum, 403 yetki, 404 kaynak, 409 sürüm/çakışma, 422 girdi, 503 hizmet kesintisidir.

| Kaynak | İşlemler | Veri ve erişim |
|---|---|---|
| /auth | POST /register, /login, /refresh, /logout; GET /me | Kimlikten accessToken ve kullanıcı; HttpOnly refresh cookie; vatandaş kaydı |
| /me/profile, /me/preferences | GET, PATCH | Hesap sahibi; profil, tercih köprüleri, müsaitlik, anket durumu |
| /cities, /districts, /categories, /interests | GET | Referans listeleri; ilçe şehirle filtrelenebilir |
| /events | GET | q, cityId, districtId, categoryId, from, to, localStart, localEnd, maxFeeMinor, maxDistanceKm, eligibility, environment, accessible, sort, page, pageSize |
| /events/{id} | GET; POST /impression, /view, /apply-click, /report; GET /eligibility, /alternatives | Katalog detayı ve durumlar; ölçüm exposureId; rapor sebep ve açıklama; uygunluk ve alternatif oturumlu |
| /recommendations | GET | Kişisel puan, gerekçe, bilinmeyen bileşenler, inceleme adayları |
| /me/favorites, /me/calendar, /me/follows | GET, POST, DELETE /{id}; POST /me/calendar/preview | Kaynak kimliğiyle kişisel koleksiyon; takvim önizleme çakışma ve ulaşım durumunu döndürür |
| /me/notifications | GET, PATCH /{id}, POST /read-all | Tür ve okundu filtresi, bildirim ayrıntısı ve bağlantı |
| /me/history, /me/goals | GET, POST, PATCH /{id}, DELETE /{id} | Katılım beyanı; hedef başlığı/durumu/kategorileri |
| /me/checklists/{eventId} | GET, PATCH /{kind}/{id} | Tipli koşul ve belge listesi; checked boolean |
| /groups | GET, POST, POST /join; POST /{id}/invite, /consent, /leave; GET /{id}/recommendations | Tek kullanımlık davet; açık onay ve grup düzeyinde sonuç |
| /plans | POST /generate, GET, POST, GET/PATCH/DELETE /{id} | Tarih, şehir, saat, bütçe kapsamı, ulaşım, isteğe bağlı grup/durak; zaman çizelgesi, uyarılar, sürüm ve sunucunun hesapladığı toplam |
| /places, /geo | GET | Ziyaret noktası; filtrelenmiş sınır kutusu ve sonuç sınırı |
| /institutions | GET /{id}, /{id}/public-events, /{id}/events; POST /{id}/events; PATCH /{id}/events/{eventId}; POST aynı yol altında /publish, /cancel, /archive; GET /{id}/statistics | Genel kurum kaydı, yetkili kurum kapsamı, kapsamlı ilan yükü ve expectedVersion, tarihli metrikler |
| /admin | GET/PATCH kullanıcı, kurum, üyelik, kategori ve rapor kaynakları; POST kurum/kategori; GET ilanlar ve /statistics | Yönetici; maskeli hesap listesi; ilan geçişleri SOAP üzerinden |
| /health/live, /health/ready | GET | Süreç ve yerel bağımlılıklar |

## SOAP 1.1

InstitutionEventService, document-literal. GetInstitution, ListInstitutionEvents, CreateEvent, UpdateEvent, PublishEvent, CancelEvent ve ArchiveEvent operasyonları. İlan verisi XSD tipli alanlar ve koşul/belge listeleri taşır. Mutasyonlar sürümü döndürür. Update/Publish/Cancel/Archive expectedVersion gerektirir. Fault erişim, doğrulama, kaynak ve sürüm nedenini taşır. Aktör kimliği gateway tarafından kısa ömürlü hedefe bağlı bir iç imzayla eklenir.

## gRPC

sanauygun.v1.RecommendationPlanningService. GetRecommendations, ScoreEvent, CheckEligibility, GetAlternatives, GetGroupRecommendations, GenerateActivityPlan, GenerateTravelPlan, ValidatePlan ve CheckConflicts. Uygunluk enum değerleri ELIGIBLE, INELIGIBLE, NEEDS_REVIEW. Gerekçe listesi, bileşen bazlı puan, etkinlik ve ziyaret kimlikleri, optional ücret, tarih aralığı ve ulaşım belirsizliği açık alanlardır. Gateway metadata'da aktör bağlamı ile son çağrı süresi gönderir. Grup yanıtı toplulaştırılmış alanlardan oluşur.

## Çalışan sözleşmeler

[OpenAPI 3.1](../packages/contracts/openapi.yaml) 71 kaynak yolunu tanımlar. [WSDL](../packages/contracts/institution.wsdl) ve [Protobuf](../packages/contracts/recommendation.proto) ağ protokollerinin kaynak sözleşmeleridir. Sağlık ve Swagger UI ayrı gateway yollarıdır. SOAP fault'ları 403 kurum kapsamı, 404 kayıt, 409 eski sürüm ve 422 geçersiz iş girdisine döner. gRPC hataları uygunluk girdisi, erişim ve kesinti durumlarında REST hata zarfına eşlenir.

Gösterim ve detay ölçümü etkinlik, tarayıcı oturumu, tür ve beş dakikalık dilimle tekilleşir. Tıklama için dilim bir dakikadır. Tıklama en fazla 30 dakikalık, aynı oturum ve etkinliğe ait bir gösterime bağlanır. Bir tarihe süzülen oran, gösterim zamanına göre tıklama alan benzersiz gösterimleri sayar. Favori sayısı anlık kayıttır.

Öneri algoritması sürümü 1.0. Bileşenler 30 ilgi, 20 hedef, 15 mesafe, 15 bütçe, 10 zaman, 5 hava ve 5 geçmiş puan ağırlığı kullanır. Eksik girdiler paydaya katılmaz. Plan saatleri İstanbul yerel saatinden ISO anlarına dönüştürülür. Ulaşım bilgisi bulunmadığında plan taslağı bu belirsizliği taşır ve kaydetme için açık onay ister.
