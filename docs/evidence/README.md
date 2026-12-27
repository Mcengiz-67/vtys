# Teslim kanıtları

Kayıtlar yerel senaryoda çalışan PostgreSQL 17.12, REST gateway, SOAP ve gRPC süreçlerinden alınır. Testte kullanılan kurumlar, ilanlar, kullanıcılar ve koordinatlar demo kapsamındadır. Ortam dosyasına ait parolalar ve token'lar kanıt çıktısına yazılmaz.

| Kanıt | İçerik |
|---|---|
| [teslim-zip.txt](teslim-zip.txt) | Teslim ZIP’inden temiz Compose kurulumu, gerçek katalog, demo rolleri, PostgreSQL rubriği ve paketli Manisa rotası |
| [sql.txt](sql.txt) | Tablo, FK, view, fonksiyon, üç CALL, rollback, SQLSTATE ve rol kapsamı |
| [integration.txt](integration.txt) | REST, SOAP, gRPC, outbox, başvuru metriği, canlı hava ve sağlayıcı belirsizliği |
| [ors-contract.txt](ors-contract.txt) | Yerel ORS HTTP örneği, gerçek gRPC gezi planı ve canlı testin anahtar durumu |
| [ors-self-hosted-manisa.txt](ors-self-hosted-manisa.txt) | Gerçek ORS motoru ve Manisa OpenStreetMap grafiğiyle matris, GeoJSON, REST–gRPC gezi ve takvim çakışması |
| [ors-compose-manisa.txt](ors-compose-manisa.txt) | Docker ağında gerçek Manisa rotası ve takvim çakışması, Edge’de gezi süreleri ve harita çizgisi |
| [ors-hosted-migration.txt](ors-hosted-migration.txt) | Yeni HeiGIT adresi, eski ayar uyumu, anahtarsız Compose gezi akışı ve yerel rota tekrar testi |
| [ors-hosted-manisa.txt](ors-hosted-manisa.txt) | Anahtarlı canlı HeiGIT yürüyüş ve sürüş matrisi, GeoJSON, Docker gezi ve takvim akışı, Edge rota çizgisi |
| [live-catalog.txt](live-catalog.txt) | 81 il, İzmir ve Bursa açık veri aktarımı, tekillik, mobil şehir filtresi ve gerçek detay |
| [public-calendar-expansion.txt](public-calendar-expansion.txt) | Manisa gösterimleri, 26 il kapsamı, gerçek ücret, saat kesinliği ve takvim regresyonu |
| [ors-self-hosted.txt](ors-self-hosted.txt) | Gerçek ORS motoru ve Heidelberg veri setiyle bağımsız rota doğrulaması |
| [compose.txt](compose.txt) | Resmi Compose CLI ile çözümlenen yapılandırma, imaj etiketleri ve motor bağlantı durumu |
| [docker-desktop-install.txt](docker-desktop-install.txt) | Docker Desktop, WSL ve Compose kurulumu, yeniden başlatma öncesi ve sonrası motor kontrolleri |
| [compose-runtime.txt](compose-runtime.txt) | Docker Engine üzerinde sıfırdan başlatma, migration, demo seed, sağlık, REST, SOAP ve gRPC |
| [SOAP istek ve yanıtı](soap-request.xml) · [yanıt](soap-response.xml) | Gerçek SOAP XML zarfları |
| [grpc-response.json](grpc-response.json) | Tipli uygunluk çağrısının gerçek yanıtı |
| [performance.txt](performance.txt) | Arama, katalog, rapor ve takvim için indeks öncesi/sonrası gerçek plan |
| [e2e.txt](e2e.txt) | Microsoft Edge mobil ve masaüstü senaryoları |
| [ui](ui/) | 390 ve 1440 px ana sayfa ekran görüntüleri |

Gerçek rota kanıtı OpenRouteService 10.2.0 ile alındı. Manisa grafiği, sınırlı bir OpenStreetMap yol kesitinden oluşturuldu. [OpenRouteService sürümü](https://github.com/GIScience/openrouteservice/releases/tag/v10.2.0) · [OpenStreetMap veri lisansı](https://www.openstreetmap.org/copyright)
