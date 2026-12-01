# Kitap360

Node.js, Express ve HTML/CSS/JavaScript ile geliştirilen kütüphane kitap takip sistemi.

## Özellikler
- Kitap listeleme, arama ve detay görüntüleme
- Yöneticiye özel kitap ekleme, düzenleme ve silme
- Kullanıcıya özel ödünç alma, iade ve işlem geçmişi
- 15 günlük iade süresi, oturum ve rol kontrolü
- JSON dosya depolaması ve 12 API endpoint

## Kurulum
Node.js kurulu olmalıdır.

```sh
npm install
node createUsers.js
node server.js
```

Tarayıcıda http://localhost:3000 adresini açın.

## Yerel demo hesapları
- Yönetici: `admin` / `Admin123!`
- Kullanıcı: `kullanici` / `Kitap123!`

`createUsers.js` kullanıcı dosyasını oluşturur veya üzerine yazar. Demo şifreleri herkese açıktır; uygulama yerel eğitim amaçlıdır, internete açık üretim ortamında kullanılmamalıdır. Oturumlar sunucu yeniden başladığında sona erer.
