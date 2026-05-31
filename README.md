# FlyTicket

Türkiye'nin 81 iline uçak bileti rezervasyon uygulaması.

## Teknolojiler
- **Frontend:** Plain HTML + CSS + JavaScript
- **Backend:** Node.js + Express
- **Veritabanı:** JSON dosya tabanlı (MongoDB gerektirmez)

## Proje Yapısı
```
dynamicwebfinal/
├── BASLAT.bat          ← Çift tıkla, her şey çalışır!
├── frontend/
│   ├── index.html      ← Ana sayfa
│   ├── styles.css      ← Tasarım
│   └── app.js          ← Uygulama mantığı
├── backend/
│   ├── server.js       ← API sunucusu
│   ├── db.js           ← JSON veritabanı
│   ├── seed.js         ← Otomatik veri yükleme
│   ├── routes/         ← API endpoint'leri
│   ├── middleware/      ← Admin yetkilendirme
│   ├── data/           ← 81 il verisi
│   └── db-data/        ← Veritabanı dosyaları (otomatik oluşur)
└── README.md
```

## Nasıl Çalıştırılır

### Yöntem 1: Tek Tıkla (En Kolay)
`BASLAT.bat` dosyasına çift tıklayın. Otomatik olarak:
1. Paketler yüklenir
2. 81 şehir ve admin hesabı oluşturulur
3. Sunucu başlar
4. Tarayıcı açılır

### Yöntem 2: Manuel
```bash
cd backend
npm install
node server.js
```
Tarayıcıda http://localhost:5000 adresini açın.

## Admin Giriş Bilgileri
- Kullanıcı adı: **admin**
- Şifre: **admin123**

## API Endpoints
| Yöntem | URL | Açıklama |
|--------|-----|----------|
| GET | /cities | Tüm şehirler |
| GET | /flights | Uçuşları listele |
| GET | /flights/:id | Uçuş detayı |
| POST | /flights | Uçuş oluştur (Admin) |
| PUT | /flights/:id | Uçuş güncelle (Admin) |
| DELETE | /flights/:id | Uçuş sil (Admin) |
| POST | /tickets | Bilet al |
| GET | /tickets | Tüm biletleri listele (Admin) |
| GET | /tickets/:email | E-posta ile bilet sorgula |
| POST | /admin/login | Admin girişi |

## Uçuş Kuralları (Backend Tarafında Kontrol Edilir)
- Türkiye'nin 81 ili seed olarak yüklenir
- Aynı şehirden aynı saatte iki uçuş kalkamaz
- Aynı şehre aynı saatte iki uçuş varamaz
- Varış zamanı kalkış zamanından sonra olmalıdır
- Kalkış ve varış şehri aynı olamaz
- Mevcut koltuk sayısı toplam koltuk sayısını aşamaz
