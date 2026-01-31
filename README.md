# YazLab2 - Sosyal Medya Platformu

## 📋 Proje Hakkında

YazLab2, kullanıcıların film, kitap ve anime içeriklerini keşfedebileceği, değerlendirebileceği ve paylaşabileceği sosyal bir medya platformudur. Kullanıcılar kendi kütüphanelerini oluşturabilir, listeler yapabilir, diğer kullanıcıları takip edebilir ve aktivitelerle etkileşime geçebilir.

### ✨ Özellikler

- 🎬 **Film Keşfi**: TMDB API entegrasyonu ile popüler filmleri görüntüleme, arama ve detaylı bilgilere erişim
- 📚 **Kitap Kütüphanesi**: Google Books API ile kitap arama, detayları görüntüleme ve kişisel kütüphane oluşturma
- 🎌 **Anime Takibi**: MyAnimeList API entegrasyonu ile anime keşfi ve takibi
- 👥 **Sosyal Etkileşim**: Kullanıcıları takip etme, aktivite akışı, beğeni ve yorum yapma
- 📝 **Liste Yönetimi**: Özel listeler oluşturma ve paylaşma
- 🔐 **Kullanıcı Yönetimi**: Kayıt, giriş, şifre sıfırlama ve e-posta doğrulama
- 📊 **Profil Sayfası**: Kişisel kütüphane, takipçiler ve takip edilenler

## 🛠️ Teknolojiler

### Backend
- **ASP.NET Core 10.0**: Modern web API framework'ü
- **C#**: Ana programlama dili
- **MySQL**: Veritabanı yönetim sistemi
- **MySql.Data (9.5.0)**: MySQL connector
- **Swagger/Swashbuckle (10.0.1)**: API dokümantasyonu
- **HttpClient**: Dış API entegrasyonları

### Frontend
- **React 19.2.0**: Kullanıcı arayüzü kütüphanesi
- **Vite 7.2.4**: Hızlı build tool ve dev server
- **React Router DOM 7.9.6**: Sayfa yönlendirme
- **React Google reCAPTCHA 3.1.0**: Bot koruması
- **ESLint**: Kod kalitesi ve standartları

### Dış API'ler
- **TMDB API**: Film verileri
- **Google Books API**: Kitap verileri
- **MyAnimeList API**: Anime verileri

## 📁 Proje Yapısı

```
YazLab2/
├── YazLab2.sln                    # Visual Studio solution dosyası
├── README.md                      # Bu dosya
├── UserProfile.jsx                # Kullanıcı profil bileşeni
└── YazLab2/                       # Ana proje klasörü
    ├── YazLab2.csproj             # C# proje dosyası
    ├── appsettings.json           # Uygulama yapılandırması
    ├── package.json               # Root paket bağımlılıkları
    ├── run.bat                    # Çalıştırma script'i
    │
    ├── BackEnd/                   # Backend katmanı
    │   ├── Program.cs             # Ana giriş noktası
    │   ├── Database.cs            # Veritabanı yönetimi
    │   ├── MailSender.cs          # E-posta gönderme servisi
    │   └── Controllers/           # API controller'ları
    │       ├── AuthController.cs         # Kimlik doğrulama
    │       ├── FilmControllers.cs        # Film işlemleri
    │       ├── BookApiController.cs      # Kitap işlemleri
    │       ├── AnimeControllers.cs       # Anime işlemleri
    │       ├── LibraryController.cs      # Kütüphane yönetimi
    │       ├── ListsController.cs        # Liste yönetimi
    │       └── ActivitiesControllers.cs  # Aktivite yönetimi
    │
    └── FrontEnd/                  # Frontend katmanı
        ├── package.json           # Frontend bağımlılıkları
        ├── vite.config.js         # Vite yapılandırması
        ├── eslint.config.js       # ESLint yapılandırması
        ├── index.html             # Ana HTML dosyası
        ├── README.md              # Frontend özgü README
        │
        └── src/                   # Kaynak kodlar
            ├── main.jsx           # React giriş noktası
            ├── App.jsx            # Ana uygulama bileşeni
            ├── index.css          # Global stiller
            ├── ListsApi.js        # Liste API istekleri
            │
            ├── Login-Register/    # Kimlik doğrulama sayfaları
            │   ├── Login.jsx
            │   ├── Register.jsx
            │   ├── forgot_password.jsx
            │   └── forgot_password_reset.jsx
            │
            ├── Home/              # Ana sayfa
            │   ├── Home.jsx
            │   └── Home.module.css
            │
            ├── Profile/           # Profil sayfaları
            │   ├── Profile.jsx
            │   ├── UserProfile.jsx
            │   ├── FollowersPage.jsx
            │   └── Profile.module.css
            │
            ├── Movie/             # Film detay sayfası
            │   ├── MovieDetail.jsx
            │   └── MovieDetail.module.css
            │
            ├── Book/              # Kitap detay sayfası
            │   ├── BookDetail.jsx
            │   └── bookDetail.css
            │
            ├── Anime/             # Anime detay sayfası
            │   ├── AnimeDetail.jsx
            │   └── AnimeDetail.css
            │
            ├── Lists/             # Liste sayfası
            │   └── ListPage.jsx
            │
            └── Feed/              # Aktivite akışı
                └── Feed.jsx
```

## 🚀 Kurulum

### Gereksinimler

- **.NET 10.0 SDK** veya üzeri
- **Node.js 18+** ve **npm**
- **MySQL Server 8.0+**
- **Git**

### 1. Projeyi Klonlama

```bash
git clone https://github.com/KaganKTK/YazLab2.git
cd YazLab2
```

### 2. Veritabanı Kurulumu

MySQL sunucunuzu çalıştırın ve `appsettings.json` dosyasındaki bağlantı bilgilerini güncelleyin:

```json
{
  "ConnectionStrings": {
    "MyConnection": "Server=localhost;User=root;Password=SIZIN_SIFRENIZ;",
    "MyDatabaseConnection": "Server=localhost;Database=SosyalMedya;User=root;Password=SIZIN_SIFRENIZ;"
  }
}
```

> **Not**: Veritabanı ve tablolar uygulama ilk çalıştırıldığında otomatik olarak oluşturulacaktır.

### 3. API Anahtarları

`appsettings.json` dosyasına kendi API anahtarlarınızı ekleyin:

```json
{
  "TMDB": {
    "ApiKey": "TMDB_API_ANAHTARINIZ"
  },
  "GoogleBooks": {
    "ApiKey": "GOOGLE_BOOKS_API_ANAHTARINIZ"
  },
  "MyAnimeList": {
    "ClientId": "MAL_CLIENT_ID_ANAHTARINIZ"
  }
}
```

#### API Anahtarlarını Alma:

- **TMDB API**: [https://www.themoviedb.org/settings/api](https://www.themoviedb.org/settings/api)
- **Google Books API**: [https://console.cloud.google.com/apis/library/books.googleapis.com](https://console.cloud.google.com/apis/library/books.googleapis.com)
- **MyAnimeList API**: [https://myanimelist.net/apiconfig](https://myanimelist.net/apiconfig)

### 4. Backend Kurulumu

```bash
cd YazLab2
dotnet restore
dotnet build
```

### 5. Frontend Kurulumu

```bash
cd YazLab2/FrontEnd
npm install
```

## ▶️ Çalıştırma

### Otomatik Başlatma (Windows)

Proje kök dizininde `run.bat` dosyası mevcutsa:

```bash
cd YazLab2
run.bat
```

### Manuel Başlatma

#### Backend'i Başlatma

```bash
cd YazLab2
dotnet run
```

Backend varsayılan olarak `https://localhost:5001` veya `http://localhost:5000` adresinde çalışacaktır.

#### Frontend'i Başlatma

Yeni bir terminal açın:

```bash
cd YazLab2/FrontEnd
npm run dev
```

Frontend varsayılan olarak `http://localhost:5173` adresinde çalışacaktır.

### Swagger API Dokümantasyonu

Backend çalışırken Swagger UI'a erişim:
```
https://localhost:5001/swagger
```

## 🔑 Ana Özellikler ve Kullanım

### Kullanıcı İşlemleri
- Yeni kullanıcı kaydı ve e-posta doğrulama
- Giriş yapma ve oturum yönetimi
- Şifre sıfırlama (e-posta ile doğrulama kodu)
- Profil düzenleme ve profil resmi yükleme

### İçerik Keşfi
- Popüler film, kitap ve anime'leri görüntüleme
- Gelişmiş arama özellikleri
- Detaylı içerik bilgileri (özet, yayın tarihi, rating, vb.)
- Önerilen içerikler

### Kütüphane Yönetimi
- Kişisel kütüphaneye içerik ekleme/çıkarma
- İzlendi, okundu, izlenecek gibi durumlar
- Puan ve yorum ekleme
- Kategorilere göre filtreleme

### Sosyal Özellikler
- Kullanıcı profil sayfaları
- Takip et/takipten çık
- Aktivite akışında paylaşımları görüntüleme
- Aktivitelere beğeni ve yorum yapma
- Özel listeler oluşturma ve paylaşma

## 🗄️ Veritabanı Şeması

Uygulama aşağıdaki ana tablolara sahiptir:

- **Kullanici**: Kullanıcı bilgileri, profil resmi, doğrulama
- **Film/Kitap/Anime**: İçerik verileri
- **Kutuphane**: Kullanıcı-içerik ilişkileri
- **Aktiviteler**: Kullanıcı aktiviteleri
- **Takip**: Takipçi-takip edilen ilişkileri
- **Listeler**: Kullanıcı listeleri
- **ListeOgeleri**: Liste içerikleri
- **Yorumlar**: Aktivitelere yapılan yorumlar
- **Reaksiyonlar**: Beğeni ve tepkiler

## 🔐 Güvenlik

- **reCAPTCHA v3**: Bot koruması
- **Şifre Hashleme**: Kullanıcı şifreleri güvenli şekilde saklanır
- **E-posta Doğrulama**: Hesap aktivasyonu için doğrulama kodu
- **CORS Politikaları**: Güvenli API erişimi
- **Input Validasyon**: SQL injection ve XSS koruması

## 🤝 Katkıda Bulunma

Katkılarınızı bekliyoruz! Lütfen şu adımları izleyin:

1. Bu depoyu fork edin
2. Yeni bir branch oluşturun (`git checkout -b feature/YeniOzellik`)
3. Değişikliklerinizi commit edin (`git commit -m 'Yeni özellik eklendi'`)
4. Branch'inizi push edin (`git push origin feature/YeniOzellik`)
5. Pull Request oluşturun

## 📝 Lisans

Bu proje eğitim amaçlı geliştirilmiştir.

## 👥 Geliştiriciler

**Kağan Burhan** - [KaganKTK](https://github.com/KaganKTK)
**Toprak** - [OxoN1](https://github.com/OxoN1)

## 📧 İletişim

Sorularınız için issue açabilir veya e-posta ile iletişime geçebilirsiniz.

## 🙏 Teşekkürler

- [TMDB](https://www.themoviedb.org/) - Film verileri için
- [Google Books](https://books.google.com/) - Kitap verileri için
- [MyAnimeList](https://myanimelist.net/) - Anime verileri için
- [React](https://react.dev/) - Frontend framework
- [ASP.NET Core](https://dotnet.microsoft.com/apps/aspnet) - Backend framework

---

⭐ Bu projeyi beğendiyseniz yıldız vermeyi unutmayın!


---


# YazLab2 - Social Media Platform

## 📋 About the Project

YazLab2 is a social media platform where users can discover, rate and share movies, books and anime. Users can build personal libraries, create lists, follow other users and interact with activities.

### ✨ Features

- 🎬 Movie discovery: view popular movies, search and get details (TMDB)
- 📚 Book library: search books and view details (Google Books)
- 🎌 Anime tracking: discover and follow anime (MyAnimeList)
- 👥 Social interactions: follow users, activity feed, likes and comments
- 📝 List management: create and share custom lists
- 🔐 User management: registration, login, password reset and email verification
- 📊 Profile page: personal library, followers and following

## 🛠️ Technologies

### Backend
- **ASP.NET Core (targeting .NET 9/10)**: Web API framework
- **C#**
- **MySQL**
- **MySql.Data** connector
- **Swagger / Swashbuckle** for API documentation
- **HttpClient** for external API calls

### Frontend
- **React**
- **Vite**
- **React Router DOM**
- **reCAPTCHA (v3)**
- **ESLint**

### External APIs
- **TMDB** for movies
- **Google Books** for books
- **MyAnimeList** for anime

## 📁 Project Structure

(See the Turkish section for a full tree) The repository includes:

- `YazLab2/` - backend project (C#)
- `FrontEnd/` - React + Vite frontend

## 🚀 Setup

### Requirements

- **.NET SDK (9 or 10)**
- **Node.js 18+** and **npm**
- **MySQL Server 8.0+**
- **Git**

### 1. Clone repository

```bash
git clone https://github.com/KaganKTK/YazLab2.git
cd YazLab2
```

### 2. Database setup

Run your MySQL server and update connection strings in `appsettings.json`:

```json
{
  "ConnectionStrings": {
    "MyConnection": "Server=localhost;User=root;Password=YOUR_PASSWORD;",
    "MyDatabaseConnection": "Server=localhost;Database=SocialMedia;User=root;Password=YOUR_PASSWORD;"
  }
}
```

> Note: The application can create database/tables on first run depending on your configuration.

### 3. API keys

Add API keys to `appsettings.json`:

```json
{
  "TMDB": { "ApiKey": "YOUR_TMDB_KEY" },
  "GoogleBooks": { "ApiKey": "YOUR_GOOGLE_BOOKS_KEY" },
  "MyAnimeList": { "ClientId": "YOUR_MAL_CLIENT_ID" }
}
```

### 4. Backend install

```bash
cd YazLab2
dotnet restore
dotnet build
```

### 5. Frontend install

```bash
cd YazLab2/FrontEnd
npm install
```

## ▶️ Running the App

### Auto-start (Windows)

If `run.bat` is present in the project root you can use it:

```bash
cd YazLab2
run.bat
```

### Manual start

#### Start backend

```bash
cd YazLab2
dotnet run
```

Backend will run on `https://localhost:5001` or `http://localhost:5000` by default.

#### Start frontend

Open a new terminal:

```bash
cd YazLab2/FrontEnd
npm run dev
```

Frontend will be served at `http://localhost:5173` by default.

### Swagger

When backend is running, check API docs at:

```
https://localhost:5001/swagger
```

## 🔑 Main Features and Usage

User flows:
- Register, verify email, login
- Password reset via email verification
- Edit profile and upload avatar

Discovery:
- Browse popular movies, books, anime
- Advanced search and filters
- View detailed content info (overview, release date, rating)
- Recommendations

Library management:
- Add/remove items to personal library
- Track statuses (watched, reading, to-watch)
- Rate and comment
- Filter by categories

Social features:
- User profile pages
- Follow/unfollow
- Activity feed with reactions and comments
- Create and share custom lists

## 🗄️ Database Schema

Main tables (representative): Users, Content (Movies/Books/Anime), Library, Activities, Follows, Lists, ListItems, Comments, Reactions

## 🔐 Security

- reCAPTCHA v3
- Password hashing
- Email verification
- CORS policies
- Input validation to reduce SQL injection / XSS risks

## 📌 API Endpoints (examples)

Frontend expects endpoints such as (adjust to actual controllers):
- `GET /api/auth/profile?email={email}`
- `GET /api/auth/search?q={query}`
- `GET /api/movies/ara?sorgu={q}&page={p}&genre={id}`
- `GET /api/movies/detay/{id}`
- `GET /api/movies/populer`
- `GET /api/books/search?...`
- `GET /api/anime/search?...`
- `GET /api/activities/recent-activities/{userId}`
- `POST /api/activities/react`
- `POST /api/activities/comment`

## 🧪 Testing & Linting

- Frontend: add/run tests and linters if configured (`npm run test`, `npm run lint`).
- Backend: add unit/integration tests (xUnit/NUnit) and run with `dotnet test`.

## 🤝 Contributing

1. Fork the repo
2. Create a branch (`git checkout -b feature/YourFeature`)
3. Commit changes (`git commit -m "Add feature"`)
4. Push and open a Pull Request

## 📝 License

This project is created for educational purposes. Add an explicit license file if you plan to publish it.

## 👥 Developers

**Kağan Burhan** - [KaganKTK](https://github.com/KaganKTK)
**Toprak** - [OxoN1](https://github.com/OxoN1)

## 📧 Contact

Open an issue or contact via email for questions.

## 🙏 Thanks

- TMDB
- Google Books
- MyAnimeList
- React
- ASP.NET Core

---

⭐ If you like this project, please give it a star!