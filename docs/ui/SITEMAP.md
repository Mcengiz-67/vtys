# Sayfa haritası

| Grup | Yol | İçerik | İzlenebilirlik |
|---:|---|---|---|
| 1 | `/giris, /kayit` | Hesap ve güvenli dönüş | F01 |
| 2 | `/anket` | Aşamalı tercihler ve kaydetme | F02 |
| 3 | `/` | Şehir, arama, kategori ve seçki | F03 F06 |
| 4 | `/kesfet` | Filtreli, sayfalı katalog | F03 F06 |
| 5 | `/oneriler` | Öneri, gerekçe ve durum | F04 F05 E05 E12 |
| 6 | `/etkinlik/:id` | İlan, başvuru, alternatif, rapor | F03 F05 F07 F08 F10 E01 E14 |
| 7 | `/harita` | Pin, liste ve konum | F09 |
| 8 | `/favoriler` | Kaydedilen ilanlar | F08 |
| 9 | `/takvim` | Takvim ve zaman uyarıları | F10 E07 |
| 10 | `/bildirimler` | Tür, okundu ve alternatif bağlantısı | F10 E09 E10 |
| 11 | `/birlikte` | Davet, onay ve ortak öneri | E02 |
| 12 | `/planlayici, /planlar/:id` | Gün/hafta, bütçe ve zaman çizelgesi | E02 E03 E06 E07 |
| 13 | `/gezi` | Durak, hava ve rota | E04 E05 E06 |
| 14 | `/etkinlik/:id/kontrol-listesi` | Kişisel koşul ve belge işaretleri | E08 |
| 15 | `/takipler, /kurum/:id` | Takip, kurum ve rozet | E10 E13 |
| 16 | `/gecmis` | Katılım beyanı | E11 |
| 17 | `/hedefler` | Hedefler ve ilgili öneriler | E12 |
| 18 | `/profil, /ayarlar` | Hesap ve anket düzenleme | F01 F02 |
| 19 | `/kurum-paneli/*` | Kurumun ilanları, koşul ve belge | F11 |
| 20 | `/admin/*` | Maskeli kullanıcı, doğrulama ve moderasyon | F12 E13 E14 |
| 21 | `/admin/istatistik, /kurum-paneli/istatistik` | Rol kapsamlı gerçek metrikler | F11 F12 |

Hesaplı vatandaş araçları oturum ister. Kurum görünümü aktif kurum üyeliğini, yönetim görünümü admin rolünü ister. Tarayıcı yönlendirmesi ve sunucu yetkisi ayrı sınırlar olarak uygulanır.
