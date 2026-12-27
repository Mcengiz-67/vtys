# PostgreSQL

PostgreSQL 17.12 migrations dosyaları sırasıyla ilişkisel çekirdeği, prosedürler ve görünüm katmanını, yetkileri, grup işlemlerini ve performans indekslerini kurar. [ER diyagramı](ERD.md) ilişkileri ve 3NF gerekçesini gösterir.

| Nesne | Uygulama çağrısı |
|---|---|
| v_active_events, v_event_details | Katalog, harita, ilan detayı, öneri ve kişisel koleksiyonlar |
| v_popular_events, v_category_statistics, v_platform_statistics | Admin istatistikleri |
| v_institution_statistics | Kurumun SOAP üzerinden istatistik ekranı |
| v_masked_users | Admin kullanıcı listesi, dar rapor rolü |
| sp_create_event | SOAP CreateEvent |
| sp_update_event | SOAP UpdateEvent, PublishEvent, ArchiveEvent |
| sp_cancel_event | SOAP CancelEvent |
| fn_event_eligibility | Tekil uygunluk, katalog filtresi, alternatif ve öneri |
| fn_calendar_conflicts | RPC çakışma ve takvim kayıt kontrolü |
| fn_mask_email | v_masked_users |
| fn_distance_km | Katalog filtre, harita ve puanlama |

Yaş, ücret, tarih, konum, üyelik ve başvuru alanları veritabanında kısıtlanır. İlan, koşul ve belge değişiklikleri ile outbox aynı transaction içindedir. Plan yazımı sürümü, etkinlik sürümlerini ve takvim özetini transaction içinde doğrular. Kişisel kayıt sorguları, aynı bağlantıdaki transaction için actor bağlamı kullanır. Bağımlı köprülerde CASCADE, tarihsel kayıtlarda arşivleme ve referans koruması kullanılır.

Testler, gerçek sorgu sonuçlarını ve PostgreSQL hata kodlarını [SQL çıktısında](evidence/sql.txt) gösterir. [Performans belgesi](PERFORMANCE.md) ölçüm yöntemini açıklar.
