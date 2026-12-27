# İster izlenebilirliği

| İster | Uygulama yolu | Kabul doğrulaması | Durum ve kanıt |
|---|---|---|---|
| F01 | auth ve profil REST, /profil | Kayıt, login, rotation ve kişisel profil | Done · [REST kayıt, refresh rotation ve tekrar](evidence/integration.txt) |
| F02 | preferences REST, /anket | Alanlar, köprüler ve tekrar düzenleme | Done · [Tercih PATCH ve kayıt akışı](evidence/integration.txt) |
| F03 | events REST, /kesfet ve detay | Aktif ve önceden kaydedilmiş ilan | Done · [Mobil keşif, ilan ve 21 grup](evidence/e2e.txt) |
| F04 | GetRecommendations, /oneriler | İki profil farklı sıra | Done · [İki gRPC profil sıralaması](evidence/integration.txt) |
| F05 | CheckEligibility ve SQL, ilan detayı | Üç sonuç ve gerekçeler | Done · [CheckEligibility gerçek Protobuf](evidence/grpc-response.json) |
| F06 | Katalog REST ve keşif filtresi | Türkçe arama, kişisel filtre ve sayfalama | Done · [Türkçe arama, kişisel uygunluk filtresi ve sayfalama](evidence/integration.txt) |
| F07 | apply-click ve ilan detayı | İzinli HTTPS, kapalı durum ve metrik | Done · [Başvuru ve ilişkilendirilmiş tıklama](evidence/integration.txt) |
| F08 | favorites REST, /favoriler | Tekillik ve sahiplik | Done · [Mobil favori ve giriş dönüşü](evidence/e2e.txt) |
| F09 | geo REST, /harita | Pin ve liste aynı filtreleri kullanır | Done · [19 filtreli pin ve harita liste yolu](evidence/integration.txt) |
| F10 | calendar, notifications ve worker | Çakışma, hatırlatma ve okundu | Done · [Takvim, outbox ve bildirim okundu](evidence/integration.txt) |
| F11 | SOAP ve kurum paneli | Yaşam döngüsü ve kurum ayrımı | Done · [SOAP XML ilan akışı ve kapsam hataları](evidence/soap-response.xml) |
| F12 | admin REST ve admin paneli | Moderasyon ve gerçek rapor | Done · [Admin rapor inceleme, tarihle rapor ve sıfır oran](evidence/integration.txt) |
| E01 | GetAlternatives ve ilan detayı | Uygunsuz kaynak için benzer aday | Done · [18+ ilan için Genç Kodlama Atölyesi](evidence/integration.txt) |
| E02 | groups REST ve GetGroupRecommendations | Onay, davet tekilliği ve gizlilik | Done · [Tek kullanımlık davet, onay ve grup gizliliği](evidence/integration.txt) |
| E03 | GenerateActivityPlan, plans REST | Gün/hafta, kaydet ve yeniden doğrula | Done · [Gün ve hafta, kaydet ve sürümlü düzenle](evidence/integration.txt) |
| E04 | GenerateTravelPlan, /gezi | Açılış, durak, rota ve belirsizlik | Done · [Canlı HeiGIT ile Manisa gezi akışı](evidence/ors-hosted-manisa.txt) · [Yerel ORS motoru](evidence/ors-self-hosted-manisa.txt) |
| E05 | Open-Meteo ve öneri | Canlı hava ile puan etkisi | Done · [Canlı Open-Meteo ve açık/kapalı alan bileşeni](evidence/integration.txt) |
| E06 | ValidatePlan ve planlayıcı | Günlük/haftalık bütçe ve belirsizlik | Done · [Günlük ve haftalık bütçe](evidence/integration.txt) |
| E07 | CheckConflicts ve takvim | Örtüşme ve ulaşım tamponu | Done · [Canlı HeiGIT ile bitişik saatlerde farklı konumlar için ulaşım çakışması](evidence/ors-hosted-manisa.txt) |
| E08 | checklists REST | Belge ve koşul sahipliği | Done · [Kalıcı belge işareti, kişisel izolasyon](evidence/e2e.txt) |
| E09 | Outbox ve bildirimler | Değişiklik ve iptalde tek alıcı kaydı | Done · [Outbox tekrarında tek iptal bildirimi](evidence/integration.txt) |
| E10 | follows ve worker | Yeni yayın, takip başlangıcı | Done · [Kurum takibi ve yeni yayın bildirimi](evidence/integration.txt) |
| E11 | history ve öneri | Beyan, kategori ve kişisel liste | Done · [Katılım beyanı ekleme, düzenleme ve kaldırma](evidence/integration.txt) |
| E12 | goals ve öneri | Hedef-kategori puanı | Done · [Kategorili hedef ve güncelleme](evidence/integration.txt) |
| E13 | admin, kurum profili ve ilan kartı | Doğrulama ve rozet | Done · [Admin doğrulaması kamuya yansır](evidence/integration.txt) |
| E14 | event reports ve admin inceleme | Gönderim, inceleme ve izolasyon | Done · [Hatalı ilan ve yönetici incelemesi](evidence/integration.txt) |
| SOA-01 | ARCHITECTURE.md ve süreç yerleşimi | Altı katman ve resmi şemayla eşleme | Done · [YZM 3219 Hafta 4 şeması 24–30. sayfalardan kod ve kanıtlarla eşlendi.](ARCHITECTURE.md) |
| SOA-02 | SOAP/WSDL | Ağ XML, fault ve DB CALL | Done · [Ayrı HTTP SOAP süreci ve CALL](evidence/soap-response.xml) |
| SOA-03 | gRPC/proto | Gerçek ağ gRPC ve hata eşleme | Done · [Ayrı HTTP/2 Protobuf süreci](evidence/grpc-response.json) |
| SOA-04 | REST/OpenAPI ve Vue | Sözleşme ve tarayıcı testi | Done · [OpenAPI ve Edge iş akışları](evidence/e2e.txt) |
| SOA-05 | Open-Meteo | Canlı tahmin öneri etkisi | Done · [Canlı hava verisi ve öneri bileşeni](evidence/integration.txt) |
| PG-01 | DDL ve ERD | Altı veya daha fazla varlık | Done · [40 tablo, 63 FK](evidence/sql.txt) |
| PG-02 | ERD ve köprü ilişkileri | 3NF ve anahtar gerekçesi | Done · [3NF, köprüler ve bileşik FK gerekçesi](ERD.md) |
| PG-03 | DDL ve transaction | PK/FK ve rollback | Done · [PK, FK ve atomik rollback](evidence/sql.txt) |
| PG-04 | DDL ve negatif SQL | PK/FK/UNIQUE/CHECK/NOT NULL | Done · [23514, 23502, 23503 ve 23505](evidence/sql.txt) |
| PG-05 | İndeksler ve performans seed | 10k ilanla dört karşılaştırma | Done · [Dört gerçek EXPLAIN ANALYZE karşılaştırması](PERFORMANCE.md) |
| PG-06 | sp_create/update/cancel_event | SOAP üzerinden üç CALL | Done · [Üç gerçek CALL ve SOAP yaşam döngüsü](evidence/sql.txt) |
| PG-07 | Yedi view | Yedi görünüm için kullanım ve sorgu | Done · [Yedi view ve runtime rolleri](evidence/sql.txt) |
| PG-08 | Dört fn_* | Uygunluk, takvim, maske ve mesafe | Done · [Dört fonksiyonun gerçek çıktısı](evidence/sql.txt) |
| PG-09 | Roller/RLS ve rapor görünümü | Runtime bağlamı ve ham erişim reddi | Done · [Kurum, kişisel RLS ve maske](evidence/sql.txt) |
| PG-10 | Vue ve Playwright | Mobil/masaüstü iş akışları | Done · [21 sayfa grubu, responsive ve CSS değişikliği](evidence/e2e.txt) |
