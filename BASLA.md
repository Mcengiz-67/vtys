# SANA UYGUN teslim paketi

## Bilgisayarda çalıştırma

ZIP’i bir klasöre çıkarın ve terminali `SANA_UYGUN` klasöründe açın. Windows ve macOS’ta Docker Desktop’ı kurup açın. Windows’ta Linux konteynerleri ve Docker’ın kurulum yönergesindeki WSL 2 seçeneği kullanılabilir. Linux’ta Docker Desktop veya Docker Engine ile Compose eklentisi yeterli. İlk kurulumda imajların ve npm paketlerinin indirilmesi için internet gerekir. Node.js ve PostgreSQL konteynerlerde gelir. [Docker Desktop kurulumu](https://docs.docker.com/get-docker/desktop/) · [Windows](https://docs.docker.com/desktop/setup/install/windows-install/) · [Linux Compose eklentisi](https://docs.docker.com/compose/install/linux/)

Node, PostgreSQL ve isteğe bağlı ORS imajlarının Linux `amd64` ve `arm64` varyantları vardır. ZIP’ten boş veritabanına kurulum Windows üzerindeki Docker Desktop Linux motorunda sınandı. [Paket test sonuçları](docs/evidence/teslim-zip.txt)

Önce `docker info` ve `docker compose version` komutlarının başarılı olduğunu kontrol edin.

**Windows PowerShell**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\baslat.ps1
```

**macOS ve Linux**

```sh
sh ./baslat.sh
```

Betik ilk çalıştırmada bilgisayara özel `.env` dosyasını üretir, PostgreSQL’i başlatır, şemayı kurar, paketteki kaynaklı gerçek kataloğu yükler ve web servislerini açar. Çalışma sırasında aşağıdaki adresleri kullanın.

| Ekran | Adres |
|---|---|
| Web sitesi | [localhost:5173](http://localhost:5173/) |
| Swagger REST API | [Swagger UI](http://localhost:5173/docs/api/) |
| OpenAPI makine çıktısı | [OpenAPI JSON](http://localhost:5173/api/openapi.json) |
| REST örneği | [İlk iki etkinlik](http://localhost:5173/api/v1/events?pageSize=2) |
| Sağlık durumu | [Hazır olma kontrolü](http://localhost:5173/health/ready) |

Paket, 20 Aralık 2026’da alınan 81 ildeki 15.805 kaynaklı katalog kaydını içerir. Bunların 13.203’ü Halk Eğitimi kursu, 1.149’u doğrulanmış spor kaydıdır. Süresi dolan ilanlar aktif listeden düşer. Kaynak verisinin güncel hâli için [eşitleme komutlarını](docs/SUNUM_REHBERI.md#etkinlikleri-nereden-aldınız) kullanın.

`5173` doluysa üretilen `.env` dosyasında `SANA_WEB_PORT=5174` ve `WEB_ORIGIN=http://localhost:5174` yapın. Komutu yeniden çalıştırın ve uygulama adreslerinde aynı portu kullanın. `docker compose ps` durumları, `docker compose logs --tail 80 web api-gateway` web ve API günlüklerini gösterir. `docker compose stop` servisi durdurur ve veritabanı verisini saklar.

## Sunum için hazır hesaplar

Tarihe bağlı gerçek kayıtlardan bağımsız bir ders demosu gerektiğinde ayrı bir Compose proje adıyla kurun. Bu kurulum için `5173` kullanan diğer kurulumu durdurun veya yukarıdaki port ayarını değiştirin.

**Windows PowerShell**

```powershell
$env:COMPOSE_PROJECT_NAME='sana-uygun-demo'
powershell -NoProfile -ExecutionPolicy Bypass -File .\baslat.ps1 -Demo
```

**macOS ve Linux**

```sh
export COMPOSE_PROJECT_NAME=sana-uygun-demo
sh ./baslat.sh --demo
```

Demo hesaplarının ortak yerel parolası üretilen `.env` içindeki `DEMO_PASSWORD` değeridir. Vatandaş `ahmet@example.org`, kurum yetkilisi `kurum1@example.org` ve yönetici `admin@example.org`. Uygunluk karşılaştırması için `deniz@example.org` kullanılır. Hazır ilanlar ve yerler uygulamada **Demo** olarak işaretlenir. İlk demo seed’i, `.env` içindeki `DEMO_ANCHOR_DATE` etrafında örnek tarihleri oluşturur. Dosyayı daha önce oluşturduysanız yeni demo veritabanını ilk kez başlatmadan önce tarihi sunum gününe ayarlayın.

Günlük gezi sunumu için Ahmet hesabıyla `/gezi` sayfasını açıp Manisa’yı ve `DEMO_ANCHOR_DATE` değerinden 15 gün sonrasını seçin. Başlangıcı 09.00, bitişi 20.00 ve bütçeyi 500 TL ayarlayın. Yürüyüş ve günlük bütçe seçenekleriyle **Plan oluştur** düğmesine basın.

## Rota çizgisi ve harita

Plan sırası, uygunluk, bütçe, PostgreSQL, REST, SOAP ve gRPC akışları ücretli bir API anahtarı olmadan gösterilebilir. ORS erişimi yoksa uygulama yol süresini belirsiz gösterir. Gerçek yol çizgisi için kendi `ORS_API_KEY` değerinizi `.env` dosyasına ekleyip öneri servisini yeniden başlatın veya paketteki Manisa yol verisiyle yerel motoru çalıştırın.

**Windows PowerShell**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\baslat.ps1 -YerelRota
```

**macOS ve Linux**

```sh
sh ./baslat.sh --yerel-rota
```

Demo hesaplarıyla kullanırken aynı komuta `-Demo` veya `--demo` seçeneğini de ekleyin. Bu yerel grafiğin kapsamı Manisa’daki paketlenmiş yol kesitidir. İlk açılışta Docker ORS imajını indirir ve grafiği üretir. Harita karoları ve etkinlik afişleri kendi sağlayıcılarından alınır. Katalog kayıtları ve kullanıcı işlemleri yerel PostgreSQL’de kalır. Yerel rota motoruyla birlikte kapatmak için `docker compose -f compose.yaml -f compose.ors.yaml stop` çalıştırın. [OpenStreetMap lisansı ve katkıcıları](https://www.openstreetmap.org/copyright)

## Sunum dosyaları

- [Sunum akışı, öğretmenin soruları, API ve SQL komutları](docs/SUNUM_REHBERI.md)
- [Proje planı ve ders isterleri](SANA_UYGUN_Proje_Plani.md) · [İster ve kanıt eşlemesi](docs/REQUIREMENTS_TRACEABILITY.md)
- [Mimari](docs/ARCHITECTURE.md) · [ER diyagramı](docs/ERD.md) · [PostgreSQL](docs/DATABASE.md) · [API sözleşmeleri](docs/API.md)
- [Test çıktıları](docs/evidence/README.md) · [Geliştirme kaydı](docs/PROGRESS.md)
