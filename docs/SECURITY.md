# Güvenlik

| Sınır | Uygulama |
|---|---|
| Vatandaş | Parametreli sorgu, sahiplik, transaction'da aktör bağlamı ve RLS |
| Başvuru | HTTPS ve onaylı kurum host'u, istemcide güvenli sekme, gerçek tıklamada metrik |
| Kurum | Güncel, etkin üyelik ve editor yazma yetkisi, SOAP servisinde tekrar kontrol |
| Grup | Süreli tek kullanımlık hash davet, açık onay, geri çekme ve ayrılma, toplu öneri |
| Admin | Durum ve üyelik kontrolü, ayrı rapor bağlantısı, SQL'de maskeli kullanıcı görünümü |
| Servis ağı | Hedefe özel kısa ömürlü imzalı aktör, SOAP XML boyut sınırı ve DTD reddi, gRPC deadline |
| Oturum | Argon2id, kısa ömürlü access JWT, hash'li dönen refresh, yeniden kullanımda aile iptali, HttpOnly çerez ve Origin kontrolü |

Runtime rollerinden yalnız gereken süreç rolü kullanılır. Rapor rolü ham kullanıcı ve token tablolarını okuyamaz. Aktör ayarı transaction bitiminde havuza taşınmaz. Tam doğum tarihi, konum geçmişi ve başvuru belgesi dosyası toplanmaz. Hava ve rota sağlayıcılarına yalnız anonim koordinatlar gider.

Odaklanmış izin, oturum, sürüm, outbox ve protokol doğrulamaları [test çıktılarında](evidence/) listelenir. Üretim dağıtımında TLS ters vekil, gerçek sırlar ve tek origin yapılandırmasıyla çalıştırılır.
