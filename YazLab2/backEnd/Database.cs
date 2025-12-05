using MySql.Data.MySqlClient; 
public static class Database
{
    public static void Baslat(string sunucuBaglantisi)
    {
        // 1. Önce veritabanı OLMADAN sunucuya bağlan (Veritabanını yaratmak için)
        // Dikkat: Burada 'Database=...' kısmı YOK! Sadece Server, User, Pass var.
        
        using (var baglanti = new MySqlConnection(sunucuBaglantisi))
        {
            baglanti.Open();

            var komut = new MySqlCommand("CREATE DATABASE IF NOT EXISTS SosyalMedya;", baglanti);
            komut.ExecuteNonQuery();

            komut.CommandText = "USE SosyalMedya;";
            komut.ExecuteNonQuery();

            //// VERI TABANINI KUR
            string tabloSql = @"
                CREATE TABLE IF NOT EXISTS Kullanici (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    Isim VARCHAR(50) NOT NULL,
                    Soyisim VARCHAR(50) NOT NULL,
                    KullaniciAdi VARCHAR(50) NOT NULL,
                    Sifre VARCHAR(100) NOT NULL,
                    Email VARCHAR(100) NOT NULL UNIQUE,
                    DogrulamaKodu VARCHAR(6),
                    DogumTarihi DATE,
                    ProfilResmi MEDIUMBLOB
                );
                CREATE TABLE IF NOT EXISTS Gonderi (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    KullaniciId INT,
                    Icerik TEXT NOT NULL,
                    Tarih DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (KullaniciId) REFERENCES Kullanici(Id)
                );
                CREATE TABLE IF NOT EXISTS Yorum (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    GonderiId INT,
                    KullaniciId INT,
                    Icerik TEXT NOT NULL,
                    Tarih DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (GonderiId) REFERENCES Gonderi(Id),
                    FOREIGN KEY (KullaniciId) REFERENCES Kullanici(Id)
                );
                CREATE TABLE IF NOT EXISTS Takip (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    TakipEdenId INT,
                    TakipEdilenId INT,
                    FOREIGN KEY (TakipEdenId) REFERENCES Kullanici(Id),
                    FOREIGN KEY (TakipEdilenId) REFERENCES Kullanici(Id)
                );
                CREATE TABLE IF NOT EXISTS Reaction (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    UserId INT NOT NULL,
                    ContentType ENUM('movie', 'book', 'anime', 'post') NOT NULL,
                    ContentId VARCHAR(100) NOT NULL,
                    ReactionType ENUM('like', 'love', 'funny', 'sad') NULL,
                    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,

                    UNIQUE(UserId, ContentType, ContentId),
                    FOREIGN KEY (UserId) REFERENCES Kullanici(Id) ON DELETE CASCADE
                );

                -- Yorumlar tablosu: kullanıcıların film/kitap/anime yorumları
                CREATE TABLE IF NOT EXISTS MediaComments (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    KullaniciId INT NOT NULL,
                    MediaType ENUM('movie', 'book', 'anime', 'post') NOT NULL,
                    MediaId VARCHAR(100) NOT NULL,
                    Comment TEXT NOT NULL,
                    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
                    UpdatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

                    INDEX IX_MC_Kullanici (KullaniciId),
                    INDEX IX_MC_Media (MediaType, MediaId),
                    FOREIGN KEY (KullaniciId) REFERENCES Kullanici(Id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

                -- Puanlar tablosu: kullanıcıların film/kitap/anime puanları
                CREATE TABLE IF NOT EXISTS MediaRatings (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    KullaniciId INT NOT NULL,
                    MediaType ENUM('movie', 'book', 'anime') NOT NULL,
                    MediaId VARCHAR(100) NOT NULL,
                    Rating DECIMAL(3,1) NOT NULL CHECK (Rating >= 0 AND Rating <= 10),
                    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
                    UpdatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

                    UNIQUE(KullaniciId, MediaType, MediaId),
                    FOREIGN KEY (KullaniciId) REFERENCES Kullanici(Id) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

                -- Kütüphane tablosu: kullanıcıların film/kitap durumlarını saklar
                CREATE TABLE IF NOT EXISTS `KullaniciKutuphanesi` (
                  `Id` INT NOT NULL AUTO_INCREMENT,
                  `KullaniciId` INT NOT NULL,
                  `ExternalId` VARCHAR(100) NULL,
                  `MediaType` VARCHAR(20) NOT NULL DEFAULT 'movie', -- 'movie' veya 'book'
                  `Baslik` VARCHAR(400) NOT NULL,
                  `PosterUrl` VARCHAR(800) NULL,
                  `Durum` TINYINT NOT NULL, -- 1=Izledim,2=Izleyecegim,3=Okudum,4=Okuyacagim
                  `Metadata` JSON NULL, -- opsiyonel (TMDB raw json vb.)
                  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  `UpdatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                  PRIMARY KEY (`Id`),
                  INDEX `IX_KK_KullaniciId` (`KullaniciId`),
                  INDEX `IX_KK_External` (`ExternalId`),
                  CONSTRAINT `FK_KK_Kullanici` FOREIGN KEY (`KullaniciId`) REFERENCES `Kullanici`(`Id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

                -- Kullanıcı tarafından oluşturulan listeler
                CREATE TABLE IF NOT EXISTS `KullaniciListeleri` (
                  `Id` INT NOT NULL AUTO_INCREMENT,
                  `KullaniciId` INT NOT NULL,
                  `Name` VARCHAR(200) NOT NULL,
                  `Description` VARCHAR(800) NULL,
                  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  `UpdatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                  PRIMARY KEY (`Id`),
                  INDEX `IX_KL_KullaniciId` (`KullaniciId`),
                  UNIQUE KEY `UK_KL_Kullanici_Name` (`KullaniciId`,`Name`),
                  CONSTRAINT `FK_KL_Kullanici` FOREIGN KEY (`KullaniciId`) REFERENCES `Kullanici`(`Id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

                -- Listelerin öğeleri (mixed media)
                CREATE TABLE IF NOT EXISTS `ListeOgeleri` (
                  `Id` INT NOT NULL AUTO_INCREMENT,
                  `ListeId` INT NOT NULL,
                  `ExternalId` VARCHAR(100) NULL,
                  `MediaType` VARCHAR(20) NULL,
                  `Baslik` VARCHAR(400) NOT NULL,
                  `PosterUrl` VARCHAR(800) NULL,
                  `Metadata` JSON NULL,
                  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                  PRIMARY KEY (`Id`),
                  INDEX `IX_LO_ListeId` (`ListeId`),
                  CONSTRAINT `FK_LO_Liste` FOREIGN KEY (`ListeId`) REFERENCES `KullaniciListeleri`(`Id`) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

                ;";
            komut.CommandText = tabloSql;
            komut.ExecuteNonQuery();

            // Eğer Kullanici tablosunda Biyografi kolonu yoksa ekle (varsa hata yoksay)
            try
            {
                using (var alter = new MySqlCommand("ALTER TABLE Kullanici ADD COLUMN Biyografi TEXT NULL;", baglanti))
                {
                    alter.ExecuteNonQuery();
                }
            }
            catch (MySqlException)
            {
                // Kolon zaten varsa veya başka bir sorun varsa yoksay (mevcut DB'lerde eklemeye çalışırken hata alınmaması için)
            }
        }
    }
}