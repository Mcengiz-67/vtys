# Kararlar

| Karar | Gerekçe ve durum |
|---|---|
| Plan kaynağı | Başlangıç çalışma ağacı boştu. İstekte eklenen v1.1 planı proje köküne özgün içerikle kopyalandı. Ek A ürün, §1 ders, §11 sıra, §12 kabul kaynağıdır. |
| Altı mantıksal katman | YZM 3219 Hafta 4 ders notunun 24–30. sayfalarındaki üstten alta modelle karşılaştırıldı. Dersin altı katmanı ve §2.1 teknik görünümü [mimari belgede](ARCHITECTURE.md) kod ve kanıtlarla eşlendi. |
| Süreç ayrımı | Gateway SOAP ve gRPC çağrılarını ağ üzerinden yapar. İşçi outbox'ı ayrı süreçten işler. |
| Zaman ve tutar | UTC anları, İstanbul yerel plan günü, DB numeric, API kuruş. Tutarı bilinmeyen öğe kesin bütçeli plana aday olmaz. |
| Demo veri | Kurgusal kurum ve ilana kaynak etiketi, güvenli örnek bağlantı. Varsayılan UI değiştirilebilir token ve bileşenlerden oluşur. |
| Harita, hava ve rota | Leaflet ile görünür harita atfı, Open-Meteo ile tahmin, ORS ile ağ ulaşımı. Varsayılan HeiGIT adresi `https://api.heigit.org/openrouteservice`. Eski resmî HTTPS adresi aynı hedefe çözülür. Yerel Compose seçeneği ile Manisa gezi ve takvim akışları ayrıca çalışır. [HeiGIT geçiş duyurusu](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912) |
| Aşama kabulü | Uygulama, doğrulama açığı veya dış bağımlılık kanıtı PROGRESS dosyasında tutulur. |
