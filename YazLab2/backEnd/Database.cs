using MySql.Data.MySqlClient; 
public static class Database
{
    public static void Baslat()
    {
        // 1. Önce veritabanı OLMADAN sunucuya bağlan (Veritabanını yaratmak için)
        // Dikkat: Burada 'Database=...' kısmı YOK! Sadece Server, User, Pass var.
        string sunucuBaglantisi = "Server=localhost;Uid=root;Pwd=freddyk123;"; 
        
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
                CREATE TABLE IF NOT EXISTS Begeni (
                    Id INT PRIMARY KEY AUTO_INCREMENT,
                    GonderiId INT,
                    KullaniciId INT,
                    FOREIGN KEY (GonderiId) REFERENCES Gonderi(Id),
                    FOREIGN KEY (KullaniciId) REFERENCES Kullanici(Id)
                );










                ;";
            komut.CommandText = tabloSql;
            komut.ExecuteNonQuery();
        }
    }
}