using Microsoft.AspNetCore.Mvc;
using MySql.Data.MySqlClient;
using System.Text.Json; 
using Microsoft.Extensions.Configuration;
using System.Collections.Generic;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _config;

        public AuthController(IConfiguration config)
        {
            _config = config;
        }

        public class ResetPasswordModel
        {
            public string Email { get; set; }
            public string Kod { get; set; }
            public string YeniSifre { get; set; }
            public string YeniSifreTekrar { get; set; }
        }
        public class LoginModel
        {
            public string Email { get; set; }
            public string Password { get; set; }
        }
        public class RegisterModel
        {
            public string Isim { get; set; }
            public string Soyisim { get; set; }
            public string Username { get; set; }
            public string Email { get; set; }
            public string Password { get; set; }

        }
        public class ForgotModel
        {
            public string Email { get; set; }
            public string CaptchaToken { get; set; } // Yeni ekledik
        }

        // Güncellenmiş model: esnek JSON alanları için JsonElement?
        public class UpdateProfileModel
        {
            public string Email { get; set; }
            public string Isim { get; set; }
            public string Soyisim { get; set; }
            public string KullaniciAdi { get; set; }
            public JsonElement? DogumTarihi { get; set; } // string veya ["2023-..."]
            public JsonElement? ProfilResmiBase64 { get; set; } // string veya ["AAA..."]
            public JsonElement? Biyografi { get; set; } // null veya string -> bu sayede boş ('') ya da null ataması yapılabilir
        }

        public class FollowModel
        {
            public string FollowerEmail { get; set; } // Takip edenin email'i
            public string FollowingEmail { get; set; } // Takip edilenin email'i
        }

        // yardımcı: email'den kullanıcı id döner (bulamazsa null)
        private int? GetUserIdByEmail(MySqlConnection connection, string email)
        {
            using (var cmd = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email LIMIT 1", connection))
            {
                cmd.Parameters.AddWithValue("@email", email);
                var obj = cmd.ExecuteScalar();
                if (obj == null) return null;
                return Convert.ToInt32(obj);
            }
        }

        // yardımcı: JsonElement? içinden string döndür (array veya string desteği)
        private string JsonElementToString(JsonElement? el)
        {
            if (el == null) return null;
            try
            {
                var value = el.Value;
                if (value.ValueKind == JsonValueKind.String)
                    return value.GetString();
                if (value.ValueKind == JsonValueKind.Array && value.GetArrayLength() > 0)
                {
                    var first = value[0];
                    if (first.ValueKind == JsonValueKind.String) return first.GetString();
                    // Eğer array içindeki ilk eleman direkt base64/veri değilse ToString ile al
                    return first.ToString();
                }
                if (value.ValueKind == JsonValueKind.Null) return null;
                // diğer tipler için ToString() güvenli fallback
                return value.ToString();
            }
            catch
            {
                return null;
            }
        }

        [HttpPost("login")]
        public IActionResult GirisYap([FromBody] LoginModel veri)
        {
            if (veri == null || string.IsNullOrEmpty(veri.Email) || string.IsNullOrEmpty(veri.Password))
            {
                return BadRequest(new { mesaj = "Lütfen kullanıcı adı ve şifreyi giriniz." });
            }

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");

                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();
                    // KullaniciAdi ve Email de sorgulanıp döndürülüyor
                    string sql = "SELECT Id, Isim, Soyisim, KullaniciAdi, Email FROM Kullanici WHERE Email=@email AND Sifre=@sifre";

                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@email", veri.Email);
                        cmd.Parameters.AddWithValue("@sifre", sha256_hash(veri.Password));

                        using (var reader = cmd.ExecuteReader())
                        {
                            if (reader.Read())
                            {
                                var userInfo = new
                                {
                                    Id = reader["Id"],
                                    Isim = reader["Isim"],
                                    Soyisim = reader["Soyisim"],
                                    KullaniciAdi = reader["KullaniciAdi"],
                                    Email = reader["Email"]
                                };

                                return Ok(new { mesaj = "Giriş Başarılı!", kullanici = userInfo });
                            }
                            else
                            {
                                return Unauthorized(new { mesaj = "Kullanıcı adı veya şifre hatalı!" });
                            }
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatası: " + ex.Message });
            }
        }

        [HttpPost("register")]
        public IActionResult KayitOl([FromBody] RegisterModel veri)
        {
            if (veri == null
                || string.IsNullOrEmpty(veri.Isim)
                || string.IsNullOrEmpty(veri.Soyisim)
                || string.IsNullOrEmpty(veri.Username)
                || string.IsNullOrEmpty(veri.Email)
                || string.IsNullOrEmpty(veri.Password))
            {
                return BadRequest(new { mesaj = "Gecersiz veri!" });
            }
            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");

                using (var connection = new MySql.Data.MySqlClient.MySqlConnection(connString))
                {
                    connection.Open();
                    string query = "INSERT INTO Kullanici (Isim, Soyisim, KullaniciAdi, Email, Sifre) VALUES (@Isim, @Soyisim, @Username, @Email, @Password)";
                    using (var command = new MySql.Data.MySqlClient.MySqlCommand(query, connection))
                    {
                        command.Parameters.AddWithValue("@Isim", veri.Isim);
                        command.Parameters.AddWithValue("@Soyisim", veri.Soyisim);
                        command.Parameters.AddWithValue("@Username", veri.Username);
                        command.Parameters.AddWithValue("@Email", veri.Email);
                        command.Parameters.AddWithValue("@Password", sha256_hash(veri.Password));
                        command.ExecuteNonQuery();
                    }
                }

                return Ok(new { mesaj = "Kayit Basarili! RAGH" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }
        public static string sha256_hash(string value)
        {
            using (var sha256 = System.Security.Cryptography.SHA256.Create())
            {
                byte[] bytes = sha256.ComputeHash(System.Text.Encoding.UTF8.GetBytes(value));
                return BitConverter.ToString(bytes).Replace("-", "").ToLowerInvariant();
            }
        }
        [HttpPost("forgot-password")]
        public async Task<IActionResult> SifremiUnuttum([FromBody] ForgotModel veri)
        {
            try
            {
                using (var client = new HttpClient())
                {
                    string secretKey = "6LdbSRcsAAAAALTSaXv6IxgO-3cAKNO3D-1X64wk"; // Senin Secret Key'in
                    string googleUrl = $"https://www.google.com/recaptcha/api/siteverify?secret={secretKey}&response={veri.CaptchaToken}";

                    var response = await client.GetStringAsync(googleUrl);

                    if (!response.Contains("\"success\": true"))
                    {
                        return BadRequest(new { mesaj = "Robot doğrulaması başarısız!" });
                    }
                }
            }
            catch
            {
                return StatusCode(500, new { mesaj = "Captcha sunucusuna ulaşılamadı." });
            }


            Random rnd = new Random();
            int uretilenKod = rnd.Next(100000, 999999);

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");

                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    string sql = "UPDATE Kullanici SET DogrulamaKodu = @kod WHERE Email = @email";

                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@kod", uretilenKod.ToString());
                        cmd.Parameters.AddWithValue("@email", veri.Email);

                        int sonuc = cmd.ExecuteNonQuery();

                        if (sonuc == 0)
                        {
                            return BadRequest(new { mesaj = "Bu e-posta adresi sistemde kayıtlı değil." });
                        }
                    }
                }

                MailHelper.KodGonder(veri.Email, uretilenKod);
                return Ok(new { mesaj = "Doğrulama kodu e-posta adresinize gönderildi." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Hata: " + ex.Message });
            }
        }

        // Yeni endpoint: email ile kullanıcı bilgisi döner (ProfilResmi base64 ile) + takip sayıları
        [HttpGet("profile")]
        public IActionResult Profil([FromQuery] string email)
        {
            if (string.IsNullOrEmpty(email))
            {
                return BadRequest(new { mesaj = "Email gerekli." });
            }

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();
                    string sql = "SELECT Id, Isim, Soyisim, KullaniciAdi, Email, DogumTarihi, ProfilResmi, Biyografi FROM Kullanici WHERE Email=@email LIMIT 1";
                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@email", email);
                        int? userId = null;
                        using (var reader = cmd.ExecuteReader())
                        {
                            if (reader.Read())
                            {
                                userId = Convert.ToInt32(reader["Id"]);
                                string profilBase64 = null;
                                if (!reader.IsDBNull(reader.GetOrdinal("ProfilResmi")))
                                {
                                    var bytes = (byte[])reader["ProfilResmi"];
                                    profilBase64 = Convert.ToBase64String(bytes);
                                }

                                // reader kapandıktan sonra takip sayıları çekilecek, fakat ilk önce userId alındı
                                var userInfo = new
                                {
                                    Id = reader["Id"],
                                    Isim = reader["Isim"],
                                    Soyisim = reader["Soyisim"],
                                    KullaniciAdi = reader["KullaniciAdi"],
                                    Email = reader["Email"],
                                    DogumTarihi = reader.IsDBNull(reader.GetOrdinal("DogumTarihi")) ? null : reader["DogumTarihi"].ToString(),
                                    ProfilResmiBase64 = profilBase64,
                                    Biyografi = reader.IsDBNull(reader.GetOrdinal("Biyografi")) ? null : reader["Biyografi"].ToString()
                                };

                                // reader using bloğundan çıkınca döndürmeye devam edeceğiz
                                // Ancak kullanıcı bilgilerini dışarı geçici tutmak için json'u oluşturup sonra takip sayıları eklenecek
                                // Bu blok sadece kullanıcı bulunduğunu garanti eder
                                // break; // reader using kapanınca devam
                            }
                            else
                            {
                                return NotFound(new { mesaj = "Kullanıcı bulunamadı." });
                            }
                        }

                        if (userId == null)
                            return NotFound(new { mesaj = "Kullanıcı bulunamadı." });

                        int followerCount = 0;
                        int followingCount = 0;

                        using (var cmdFollowers = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdilenId = @id", connection))
                        {
                            cmdFollowers.Parameters.AddWithValue("@id", userId.Value);
                            followerCount = Convert.ToInt32(cmdFollowers.ExecuteScalar());
                        }

                        using (var cmdFollowing = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdenId = @id", connection))
                        {
                            cmdFollowing.Parameters.AddWithValue("@id", userId.Value);
                            followingCount = Convert.ToInt32(cmdFollowing.ExecuteScalar());
                        }

                        // tekrar kullanıcıyı çek (temiz şekilde) ve takip sayılarını ekle
                        string sql2 = "SELECT Id, Isim, Soyisim, KullaniciAdi, Email, DogumTarihi, ProfilResmi, Biyografi FROM Kullanici WHERE Id=@id LIMIT 1";
                        using (var cmd2 = new MySqlCommand(sql2, connection))
                        {
                            cmd2.Parameters.AddWithValue("@id", userId.Value);
                            using (var reader2 = cmd2.ExecuteReader())
                            {
                                if (reader2.Read())
                                {
                                    string profilBase64 = null;
                                    if (!reader2.IsDBNull(reader2.GetOrdinal("ProfilResmi")))
                                    {
                                        var bytes = (byte[])reader2["ProfilResmi"];
                                        profilBase64 = Convert.ToBase64String(bytes);
                                    }

                                    var userInfo = new
                                    {
                                        Id = reader2["Id"],
                                        Isim = reader2["Isim"],
                                        Soyisim = reader2["Soyisim"],
                                        KullaniciAdi = reader2["KullaniciAdi"],
                                        Email = reader2["Email"],
                                        DogumTarihi = reader2.IsDBNull(reader2.GetOrdinal("DogumTarihi")) ? null : reader2["DogumTarihi"].ToString(),
                                        ProfilResmiBase64 = profilBase64,
                                        Biyografi = reader2.IsDBNull(reader2.GetOrdinal("Biyografi")) ? null : reader2["Biyografi"].ToString(),
                                        FollowerCount = followerCount,
                                        FollowingCount = followingCount
                                    };

                                    return Ok(new { kullanici = userInfo });
                                }
                            }
                        }

                        return StatusCode(500, new { mesaj = "Kullanıcı alınamadı (son adım)." });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatası: " + ex.Message });
            }
        }

        // Yeni endpoint: KullaniciAdi içinde arama yapar
        [HttpGet("search")]
        public IActionResult Search([FromQuery] string q)
        {
            if (string.IsNullOrWhiteSpace(q))
            {
                return BadRequest(new { mesaj = "Sorgu (q) gerekli." });
            }

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                var results = new List<object>();

                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();
                    string sql = "SELECT Id, Isim, Soyisim, KullaniciAdi, Email, ProfilResmi FROM Kullanici WHERE KullaniciAdi LIKE @q LIMIT 50";
                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@q", "%" + q + "%");
                        using (var reader = cmd.ExecuteReader())
                        {
                            while (reader.Read())
                            {
                                string profilBase64 = null;
                                if (!reader.IsDBNull(reader.GetOrdinal("ProfilResmi")))
                                {
                                    var bytes = (byte[])reader["ProfilResmi"];
                                    profilBase64 = Convert.ToBase64String(bytes);
                                }

                                results.Add(new
                                {
                                    Id = reader["Id"],
                                    Isim = reader["Isim"],
                                    Soyisim = reader["Soyisim"],
                                    KullaniciAdi = reader["KullaniciAdi"],
                                    Email = reader["Email"],
                                    ProfilResmiBase64 = profilBase64
                                });
                            }
                        }
                    }
                }

                return Ok(new { kullanicilar = results });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatası: " + ex.Message });
            }
        }

        // Yeni endpoint: profil güncelleme
        [HttpPost("update-profile")]
        public IActionResult GuncelleProfil([FromBody] UpdateProfileModel veri)
        {
            // Gelen isteği logla (debug için)
            try
            {
                Console.WriteLine("=== update-profile request ===");
                Console.WriteLine(JsonSerializer.Serialize(veri));
            }
            catch { /* log hatası yoksay */ }

            if (veri == null || string.IsNullOrEmpty(veri.Email))
            {
                return BadRequest(new { mesaj = "Email gerekli." });
            }

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    // Kullanıcı var mı kontrol et
                    string checkSql = "SELECT Id FROM Kullanici WHERE Email = @email";
                    using (var checkCmd = new MySqlCommand(checkSql, connection))
                    {
                        checkCmd.Parameters.AddWithValue("@email", veri.Email);
                        var exists = checkCmd.ExecuteScalar();
                        if (exists == null)
                            return NotFound(new { mesaj = "Kullanıcı bulunamadı." });
                    }

                    // Gelen JsonElement alanlarını stringe çevir
                    var dogumStr = JsonElementToString(veri.DogumTarihi);
                    var profilBase64Str = JsonElementToString(veri.ProfilResmiBase64);
                    var biyografiStr = JsonElementToString(veri.Biyografi);
                    var biyografiProvided = veri.Biyografi != null; // property istekte varsa true (null da olabilir)

                    // Güncellenecek alanları oluştur
                    var updates = new List<string>();
                    if (!string.IsNullOrEmpty(veri.Isim)) updates.Add("Isim = @isim");
                    if (!string.IsNullOrEmpty(veri.Soyisim)) updates.Add("Soyisim = @soyisim");
                    if (!string.IsNullOrEmpty(veri.KullaniciAdi)) updates.Add("KullaniciAdi = @kullaniciAdi");
                    if (!string.IsNullOrEmpty(dogumStr)) updates.Add("DogumTarihi = @dogumTarihi");
                    if (!string.IsNullOrEmpty(profilBase64Str)) updates.Add("ProfilResmi = @profilResmi");
                    if (biyografiProvided) updates.Add("Biyografi = @biyografi"); // istekte var ise güncelle (null -> NULL atanır)

                    if (updates.Count == 0)
                    {
                        return BadRequest(new { mesaj = "Güncellenecek alan yok." });
                    }

                    string updateSql = "UPDATE Kullanici SET " + string.Join(", ", updates) + " WHERE Email = @email";
                    using (var cmd = new MySqlCommand(updateSql, connection))
                    {
                        cmd.Parameters.AddWithValue("@email", veri.Email);
                        if (!string.IsNullOrEmpty(veri.Isim)) cmd.Parameters.AddWithValue("@isim", veri.Isim);
                        if (!string.IsNullOrEmpty(veri.Soyisim)) cmd.Parameters.AddWithValue("@soyisim", veri.Soyisim);
                        if (!string.IsNullOrEmpty(veri.KullaniciAdi)) cmd.Parameters.AddWithValue("@kullaniciAdi", veri.KullaniciAdi);

                        if (!string.IsNullOrEmpty(dogumStr))
                        {
                            if (DateTime.TryParse(dogumStr, out DateTime dt))
                                cmd.Parameters.AddWithValue("@dogumTarihi", dt);
                            else
                                cmd.Parameters.AddWithValue("@dogumTarihi", DBNull.Value);
                        }

                        if (!string.IsNullOrEmpty(profilBase64Str))
                        {
                            try
                            {
                                var bytes = Convert.FromBase64String(profilBase64Str);
                                cmd.Parameters.AddWithValue("@profilResmi", bytes);
                            }
                            catch
                            {
                                cmd.Parameters.AddWithValue("@profilResmi", DBNull.Value);
                            }
                        }

                        if (biyografiProvided)
                        {
                            if (biyografiStr != null)
                                cmd.Parameters.AddWithValue("@biyografi", biyografiStr);
                            else
                                cmd.Parameters.AddWithValue("@biyografi", DBNull.Value);
                        }

                        cmd.ExecuteNonQuery();
                    }

                    // Güncellenmiş kullanıcıyı geri çek ve takip sayıları ekle
                    string sql = "SELECT Id, Isim, Soyisim, KullaniciAdi, Email, DogumTarihi, ProfilResmi, Biyografi FROM Kullanici WHERE Email=@email LIMIT 1";
                    using (var cmd2 = new MySqlCommand(sql, connection))
                    {
                        cmd2.Parameters.AddWithValue("@email", veri.Email);
                        using (var reader = cmd2.ExecuteReader())
                        {
                            if (reader.Read())
                            {
                                int userId = Convert.ToInt32(reader["Id"]);
                                string profilBase64 = null;
                                if (!reader.IsDBNull(reader.GetOrdinal("ProfilResmi")))
                                {
                                    var b = (byte[])reader["ProfilResmi"];
                                    profilBase64 = Convert.ToBase64String(b);
                                }

                                int followerCount = 0;
                                int followingCount = 0;
                                reader.Close(); // reader'ı kapatıp sorguları çalıştır
                                using (var c1 = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdilenId = @id", connection))
                                {
                                    c1.Parameters.AddWithValue("@id", userId);
                                    followerCount = Convert.ToInt32(c1.ExecuteScalar());
                                }
                                using (var c2 = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdenId = @id", connection))
                                {
                                    c2.Parameters.AddWithValue("@id", userId);
                                    followingCount = Convert.ToInt32(c2.ExecuteScalar());
                                }

                                // Tekrar oku temiz şekilde
                                using (var cmd3 = new MySqlCommand("SELECT Id, Isim, Soyisim, KullaniciAdi, Email, DogumTarihi, ProfilResmi, Biyografi FROM Kullanici WHERE Id=@id LIMIT 1", connection))
                                {
                                    cmd3.Parameters.AddWithValue("@id", userId);
                                    using (var r3 = cmd3.ExecuteReader())
                                    {
                                        if (r3.Read())
                                        {
                                            string pBase64 = null;
                                            if (!r3.IsDBNull(r3.GetOrdinal("ProfilResmi")))
                                            {
                                                var b2 = (byte[])r3["ProfilResmi"];
                                                pBase64 = Convert.ToBase64String(b2);
                                            }

                                            var userInfo = new
                                            {
                                                Id = r3["Id"],
                                                Isim = r3["Isim"],
                                                Soyisim = r3["Soyisim"],
                                                KullaniciAdi = r3["KullaniciAdi"],
                                                Email = r3["Email"],
                                                DogumTarihi = r3.IsDBNull(r3.GetOrdinal("DogumTarihi")) ? null : r3["DogumTarihi"].ToString(),
                                                ProfilResmiBase64 = pBase64,
                                                Biyografi = r3.IsDBNull(r3.GetOrdinal("Biyografi")) ? null : r3["Biyografi"].ToString(),
                                                FollowerCount = followerCount,
                                                FollowingCount = followingCount
                                            };

                                            return Ok(new { mesaj = "Profil güncellendi.", kullanici = userInfo });
                                        }
                                    }
                                }
                            }
                        }
                    }

                    return StatusCode(500, new { mesaj = "Güncelleme sonrası kullanıcı alınamadı." });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatası: " + ex.Message });
            }
        }

        [HttpPost("reset-password")]
        public IActionResult SifreYenile([FromBody] ResetPasswordModel veri)
        {
            try
            {
                if (veri.YeniSifre != veri.YeniSifreTekrar)
                {
                    return BadRequest(new { mesaj = "Yeni şifreler uyuşmuyor!" });
                }

                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    // 1. KONTROL: Kod ve Email uyuşuyor mu?
                    string checkSql = "SELECT Id FROM Kullanici WHERE Email=@email AND DogrulamaKodu=@kod";
                    using (var cmd = new MySqlCommand(checkSql, connection))
                    {
                        cmd.Parameters.AddWithValue("@email", veri.Email);
                        cmd.Parameters.AddWithValue("@kod", veri.Kod);

                        // ExecuteScalar: Tek bir değer (Id) döner, bulamazsa null döner
                        var sonuc = cmd.ExecuteScalar();

                        if (sonuc == null)
                        {
                            return BadRequest(new { mesaj = "Girdiğiniz kod hatalı!" });
                        }
                    }

                    // 2. GÜNCELLEME: Şifreyi değiştir ve kodu sil (NULL yap)
                    string updateSql = "UPDATE Kullanici SET Sifre=@yeniSifre, DogrulamaKodu=NULL WHERE Email=@email";
                    using (var cmd = new MySqlCommand(updateSql, connection))
                    {
                        // Şifreleme fonksiyonunu (sha256_hash) kullandığından emin ol
                        cmd.Parameters.AddWithValue("@yeniSifre", sha256_hash(veri.YeniSifre));
                        cmd.Parameters.AddWithValue("@email", veri.Email);
                        cmd.ExecuteNonQuery();
                    }
                }

                return Ok(new { mesaj = "Şifreniz başarıyla değiştirildi. Giriş yapabilirsiniz." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Hata: " + ex.Message });
            }
        }

        [HttpPost("follow")]
        public IActionResult TakipEt([FromBody] FollowModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.FollowerEmail) || string.IsNullOrEmpty(model.FollowingEmail))
                return BadRequest(new { mesaj = "Gereken veriler eksik." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    var followerId = GetUserIdByEmail(connection, model.FollowerEmail);
                    var followingId = GetUserIdByEmail(connection, model.FollowingEmail);

                    if (followerId == null || followingId == null)
                        return NotFound(new { mesaj = "Kullanıcı(lar) bulunamadı." });

                    // Aynı kayıt varsa tekrar ekleme
                    using (var checkCmd = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdenId = @follower AND TakipEdilenId = @following", connection))
                    {
                        checkCmd.Parameters.AddWithValue("@follower", followerId.Value);
                        checkCmd.Parameters.AddWithValue("@following", followingId.Value);
                        var exists = Convert.ToInt32(checkCmd.ExecuteScalar());
                        if (exists > 0)
                            return Ok(new { mesaj = "Zaten takip ediliyor." });
                    }

                    using (var insertCmd = new MySqlCommand("INSERT INTO Takip (TakipEdenId, TakipEdilenId) VALUES (@follower, @following)", connection))
                    {
                        insertCmd.Parameters.AddWithValue("@follower", followerId.Value);
                        insertCmd.Parameters.AddWithValue("@following", followingId.Value);
                        insertCmd.ExecuteNonQuery();
                    }

                    return Ok(new { mesaj = "Takip başarılı." });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }

        [HttpPost("unfollow")]
        public IActionResult TakiptenCikar([FromBody] FollowModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.FollowerEmail) || string.IsNullOrEmpty(model.FollowingEmail))
                return BadRequest(new { mesaj = "Gereken veriler eksik." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    var followerId = GetUserIdByEmail(connection, model.FollowerEmail);
                    var followingId = GetUserIdByEmail(connection, model.FollowingEmail);

                    if (followerId == null || followingId == null)
                        return NotFound(new { mesaj = "Kullanıcı(lar) bulunamadı." });

                    using (var delCmd = new MySqlCommand("DELETE FROM Takip WHERE TakipEdenId = @follower AND TakipEdilenId = @following", connection))
                    {
                        delCmd.Parameters.AddWithValue("@follower", followerId.Value);
                        delCmd.Parameters.AddWithValue("@following", followingId.Value);
                        var affected = delCmd.ExecuteNonQuery();
                        if (affected == 0)
                            return Ok(new { mesaj = "Takip kaydı bulunamadı." });
                    }

                    return Ok(new { mesaj = "Takipten çıkıldı." });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }

        [HttpGet("is-following")]
        public IActionResult IsFollowing([FromQuery] string followerEmail, [FromQuery] string followingEmail)
        {
            if (string.IsNullOrEmpty(followerEmail) || string.IsNullOrEmpty(followingEmail))
                return BadRequest(new { mesaj = "Email parametreleri gerekli." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    var followerId = GetUserIdByEmail(connection, followerEmail);
                    var followingId = GetUserIdByEmail(connection, followingEmail);

                    if (followerId == null || followingId == null)
                        return Ok(new { isFollowing = false }); // kullanıcı yoksa takip yok say

                    using (var cmd = new MySqlCommand("SELECT COUNT(1) FROM Takip WHERE TakipEdenId = @follower AND TakipEdilenId = @following", connection))
                    {
                        cmd.Parameters.AddWithValue("@follower", followerId.Value);
                        cmd.Parameters.AddWithValue("@following", followingId.Value);
                        var exists = Convert.ToInt32(cmd.ExecuteScalar());
                        return Ok(new { isFollowing = exists > 0 });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }

        // Yeni: bir kullanıcının takipçilerini döner (TakipEdenler)
        [HttpGet("followers")]
        public IActionResult Followers([FromQuery] string email)
        {
            if (string.IsNullOrEmpty(email))
                return BadRequest(new { mesaj = "Email gerekli." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    // hedef kullanıcının Id'sini bul
                    var targetId = GetUserIdByEmail(connection, email);
                    if (targetId == null)
                        return NotFound(new { mesaj = "Kullanıcı bulunamadı." });

                    var results = new List<object>();
                    string sql = @"
                        SELECT k.Id, k.Isim, k.Soyisim, k.KullaniciAdi, k.Email, k.ProfilResmi
                        FROM Takip t
                        INNER JOIN Kullanici k ON t.TakipEdenId = k.Id
                        WHERE t.TakipEdilenId = @id
                        LIMIT 1000";

                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@id", targetId.Value);
                        using (var reader = cmd.ExecuteReader())
                        {
                            while (reader.Read())
                            {
                                string profilBase64 = null;
                                if (!reader.IsDBNull(reader.GetOrdinal("ProfilResmi")))
                                {
                                    var bytes = (byte[])reader["ProfilResmi"];
                                    profilBase64 = Convert.ToBase64String(bytes);
                                }

                                results.Add(new
                                {
                                    Id = reader["Id"],
                                    Isim = reader["Isim"],
                                    Soyisim = reader["Soyisim"],
                                    KullaniciAdi = reader["KullaniciAdi"],
                                    Email = reader["Email"],
                                    ProfilResmiBase64 = profilBase64
                                });
                            }
                        }
                    }

                    return Ok(new { takipciler = results });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }

        // Yeni: bir kullanıcının takip ettiklerini döner (TakipEdilenler)
        [HttpGet("following")]
        public IActionResult Following([FromQuery] string email)
        {
            if (string.IsNullOrEmpty(email))
                return BadRequest(new { mesaj = "Email gerekli." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var connection = new MySqlConnection(connString))
                {
                    connection.Open();

                    // hedef kullanıcının Id'sini bul
                    var userId = GetUserIdByEmail(connection, email);
                    if (userId == null)
                        return NotFound(new { mesaj = "Kullanıcı bulunamadı." });

                    var results = new List<object>();
                    string sql = @"
                        SELECT k.Id, k.Isim, k.Soyisim, k.KullaniciAdi, k.Email, k.ProfilResmi
                        FROM Takip t
                        INNER JOIN Kullanici k ON t.TakipEdilenId = k.Id
                        WHERE t.TakipEdenId = @id
                        LIMIT 1000";

                    using (var cmd = new MySqlCommand(sql, connection))
                    {
                        cmd.Parameters.AddWithValue("@id", userId.Value);
                        using (var reader = cmd.ExecuteReader())
                        {
                            while (reader.Read())
                            {
                                string profilBase64 = null;
                                if (!reader.IsDBNull(reader.GetOrdinal("ProfilResmi")))
                                {
                                    var bytes = (byte[])reader["ProfilResmi"];
                                    profilBase64 = Convert.ToBase64String(bytes);
                                }

                                results.Add(new
                                {
                                    Id = reader["Id"],
                                    Isim = reader["Isim"],
                                    Soyisim = reader["Soyisim"],
                                    KullaniciAdi = reader["KullaniciAdi"],
                                    Email = reader["Email"],
                                    ProfilResmiBase64 = profilBase64
                                });
                            }
                        }
                    }

                    return Ok(new { takipEdilenler = results });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu hatası: " + ex.Message });
            }
        }
    }
}