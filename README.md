# Sana Uygun

Şehirlerdeki etkinlikleri bulmak ve planlamak için yaptığımız proje. Kullanıcılar etkinliklere bakabilir, favorilerine ekleyebilir ve plan oluşturabilir. Kurumlar da ilanlarını yönetebilir.

## Çalıştırma

Docker Desktop kurulu ve açık olmalı. Windows'ta proje klasöründe PowerShell açıp şu komutu çalıştırın.

~~~powershell
.\baslat.ps1
~~~

Linux veya macOS için

~~~sh
sh baslat.sh
~~~

İlk açılış biraz sürebilir. Komut tamamlanınca tarayıcıdan http://localhost:5173 adresini açın. Örnek kullanıcılarla denemek için Windows'ta .\baslat.ps1 -Demo, diğer sistemlerde sh baslat.sh --demo kullanabilirsiniz.

## Kapatma

~~~sh
docker compose down
~~~

Manisa yol verisi [OpenStreetMap katkıcılarına](https://www.openstreetmap.org/copyright) aittir ve [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) ile lisanslanmıştır.
