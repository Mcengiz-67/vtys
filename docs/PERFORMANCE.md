# PostgreSQL performans ölçümü

PostgreSQL 17.12 üzerinde, aynı oturumda ve aynı 10.000 ilan, 100.000 metrik ve 35.000 takvim kaydı ile ölçüldü. Her sorgu ölçümden önce bir kez çalıştırıldı. Çalıştırma süresi PostgreSQL'in `EXPLAIN (ANALYZE, BUFFERS)` çıktısından alınmıştır.

| Seçici sorgu | İkincil indeks öncesi | İndeksli | Yerel buffer erişimi |
|---|---:|---:|---:|
| Türkçe normalize başlık araması | 0,667 ms | 0,060 ms | 134 → 42 |
| Yayımlanmış kategori ve tarih filtresi | 0,552 ms | 0,043 ms | 134 → 14 |
| İlan ve tarih filtresiyle metrik toplama | 4,086 ms | 0,042 ms | 637 → 8 |
| Kullanıcı ve tarih aralığında takvim | 1,798 ms | 0,046 ms | 176 → 30 |

Temsilî arama seçiciliği, ölçüm verisindeki şehir etkinlikleri ve takvim dağılımı için geçerlidir. Deney, üretim sorgularının arama, kategori/tarih, ilan bazlı rapor ve takvim erişim desenlerini geçici tablolarda izole eder. Süreler tek sıcak yerel ölçümdür. Ağ, RLS, eşzamanlı yük, disk soğukluğu ve tüm platform raporu bu karşılaştırmada ölçülmedi. Tam EXPLAIN planları [ölçüm çıktısında](evidence/performance.txt) yer alır.

`npm run db:performance` geçici tabloları ve indeksleri bir işlem içinde oluşturur. Komut, test sonunda işlemi geri alır. Gerçek sorgu yollarındaki indeksler [001_model.sql](../db/migrations/001_model.sql) ve [008_query_indexes.sql](../db/migrations/008_query_indexes.sql) dosyalarındadır.
