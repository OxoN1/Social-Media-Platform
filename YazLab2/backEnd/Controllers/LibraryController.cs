using Microsoft.AspNetCore.Mvc;
using MySql.Data.MySqlClient;
using Microsoft.Extensions.Configuration;
using System.Text.Json;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class LibraryController : ControllerBase
    {
        private readonly IConfiguration _config;
        public LibraryController(IConfiguration config)
        {
            _config = config;
        }

        public class AddModel
        {
            public string Email { get; set; }
            public string ExternalId { get; set; } // int yerine string yaptık
            public string MediaType { get; set; }
            public string Baslik { get; set; }
            public string PosterUrl { get; set; }
            public int Durum { get; set; }
            public string Metadata { get; set; } // JsonElement yerine string
        }

        public class UpdateStatusModel
        {
            public string Email { get; set; }
            public int EntryId { get; set; }
            public int Durum { get; set; }
        }

        public class DeleteModel
        {
            public string Email { get; set; }
            public int EntryId { get; set; }
        }

        // Helper: get KullaniciId by email
        private int? GetKullaniciId(MySqlConnection conn, string email)
        {
            using (var cmd = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email LIMIT 1", conn))
            {
                cmd.Parameters.AddWithValue("@email", email);
                var v = cmd.ExecuteScalar();
                if (v == null) return null;
                return Convert.ToInt32(v);
            }
        }

        [HttpGet("list")]
        public IActionResult List([FromQuery] string email)
        {
            if (string.IsNullOrEmpty(email)) return BadRequest(new { mesaj = "Email gerekli." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullan�c� bulunamad�." });

                    using (var cmd = new MySqlCommand("SELECT Id, ExternalId, MediaType, Baslik, PosterUrl, Durum, Metadata, CreatedAt, UpdatedAt FROM KullaniciKutuphanesi WHERE KullaniciId = @kid ORDER BY CreatedAt DESC", conn))
                    {
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);
                        using (var reader = cmd.ExecuteReader())
                        {
                            var list = new List<object>();
                            while (reader.Read())
                            {
                                list.Add(new {
                                    Id = reader["Id"],
                                    ExternalId = reader.IsDBNull(reader.GetOrdinal("ExternalId")) ? null : reader["ExternalId"],
                                    MediaType = reader["MediaType"],
                                    Baslik = reader["Baslik"],
                                    PosterUrl = reader.IsDBNull(reader.GetOrdinal("PosterUrl")) ? null : reader["PosterUrl"],
                                    Durum = reader["Durum"],
                                    Metadata = reader.IsDBNull(reader.GetOrdinal("Metadata")) ? null : reader["Metadata"].ToString(),
                                    CreatedAt = reader["CreatedAt"],
                                    UpdatedAt = reader["UpdatedAt"]
                                });
                            }
                            return Ok(new { kutuphane = list });
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatas�: " + ex.Message });
            }
        }

        [HttpPost("add")]
        public IActionResult Add([FromBody] AddModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email) || string.IsNullOrEmpty(model.Baslik))
                return BadRequest(new { mesaj = "Ge�ersiz veri." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullan�c� bulunamad�." });

                    // Metadata -> JSON string veya null
                    string metadataStr = model.Metadata;

                    using (var cmd = new MySqlCommand(@"INSERT INTO KullaniciKutuphanesi
                        (KullaniciId, ExternalId, MediaType, Baslik, PosterUrl, Durum, Metadata)
                        VALUES (@kid, @external, @media, @baslik, @poster, @durum, @metadata); SELECT LAST_INSERT_ID();", conn))
                    {
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);
                        cmd.Parameters.AddWithValue("@external", string.IsNullOrEmpty(model.ExternalId) ? (object)DBNull.Value : model.ExternalId);
                        cmd.Parameters.AddWithValue("@media", string.IsNullOrEmpty(model.MediaType) ? "movie" : model.MediaType);
                        cmd.Parameters.AddWithValue("@baslik", model.Baslik);
                        cmd.Parameters.AddWithValue("@poster", string.IsNullOrEmpty(model.PosterUrl) ? (object)DBNull.Value : model.PosterUrl);
                        cmd.Parameters.AddWithValue("@durum", model.Durum);
                        cmd.Parameters.AddWithValue("@metadata", string.IsNullOrEmpty(metadataStr) ? (object)DBNull.Value : metadataStr);

                        var insertedId = cmd.ExecuteScalar();
                        return Ok(new { mesaj = "Eklendi", Id = insertedId });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Ekleme Hatas�: " + ex.Message });
            }
        }

        [HttpPost("update-status")]
        public IActionResult UpdateStatus([FromBody] UpdateStatusModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email))
                return BadRequest(new { mesaj = "Ge�ersiz veri." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullan�c� bulunamad�." });

                    using (var cmd = new MySqlCommand("UPDATE KullaniciKutuphanesi SET Durum = @durum WHERE Id = @id AND KullaniciId = @kid", conn))
                    {
                        cmd.Parameters.AddWithValue("@durum", model.Durum);
                        cmd.Parameters.AddWithValue("@id", model.EntryId);
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);

                        int affected = cmd.ExecuteNonQuery();
                        if (affected == 0) return BadRequest(new { mesaj = "Kay�t bulunamad� veya yetkisiz." });

                        return Ok(new { mesaj = "G�ncellendi" });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "G�ncelleme Hatas�: " + ex.Message });
            }
        }

        [HttpPost("delete")]
        public IActionResult Delete([FromBody] DeleteModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email))
                return BadRequest(new { mesaj = "Ge�ersiz veri." });

            try
            {
                Console.WriteLine($"[LibraryController.Delete] Request - Email: {model.Email}, EntryId: {model.EntryId}");

                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null)
                    {
                        Console.WriteLine($"[LibraryController.Delete] Kullan�c� bulunamad�: {model.Email}");
                        return NotFound(new { mesaj = "Kullan�c� bulunamad�." });
                    }

                    using (var cmd = new MySqlCommand("DELETE FROM KullaniciKutuphanesi WHERE Id = @id AND KullaniciId = @kid", conn))
                    {
                        cmd.Parameters.AddWithValue("@id", model.EntryId);
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);

                        int affected = cmd.ExecuteNonQuery();
                        Console.WriteLine($"[LibraryController.Delete] Affected rows: {affected}");

                        if (affected == 0)
                        {
                            // Daha a��klay�c� d�n: kay�t yok veya kullan�c� yetkisi yok
                            return BadRequest(new { mesaj = "Kay�t bulunamad� veya bu kay�t size ait de�il." });
                        }

                        return Ok(new { mesaj = "Silindi", affected = affected });
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[LibraryController.Delete] Hata: {ex}");
                return StatusCode(500, new { mesaj = "Silme Hatas�: " + ex.Message });
            }
        }
    }
}