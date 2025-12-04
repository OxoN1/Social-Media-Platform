using Microsoft.AspNetCore.Mvc;
using MySql.Data.MySqlClient;
using Microsoft.Extensions.Configuration;
using System.Text.Json;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ListsController : ControllerBase
    {
        private readonly IConfiguration _config;
        public ListsController(IConfiguration config)
        {
            _config = config;
        }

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

        public class CreateListModel
        {
            public string Email { get; set; }
            public string Name { get; set; }
            // Description artýk nullable: gönderilmezse null gelir ve DB'ye DBNull.Value olarak yazýlýr
            public string? Description { get; set; }
        }

        public class AddItemModel
        {
            public string Email { get; set; }
            public int ListId { get; set; }
            public string ExternalId { get; set; }
            public string MediaType { get; set; }
            public string Baslik { get; set; }
            public string PosterUrl { get; set; }
            public string Metadata { get; set; }
        }

        public class RemoveItemModel
        {
            public string Email { get; set; }
            public int ListId { get; set; }
            public int ItemId { get; set; }
        }

        public class DeleteListModel
        {
            public string Email { get; set; }
            public int ListId { get; set; }
        }

        [HttpGet]
        public IActionResult GetLists([FromQuery] string email)
        {
            if (string.IsNullOrEmpty(email)) return BadRequest(new { mesaj = "Email gerekli." });
            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var cmd = new MySqlCommand("SELECT Id, Name, Description, CreatedAt, UpdatedAt FROM KullaniciListeleri WHERE KullaniciId = @kid ORDER BY CreatedAt DESC", conn))
                    {
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);
                        using (var reader = cmd.ExecuteReader())
                        {
                            var list = new List<object>();
                            while (reader.Read())
                            {
                                list.Add(new {
                                    Id = Convert.ToInt32(reader["Id"]),
                                    Name = reader["Name"]?.ToString(),
                                    Description = reader.IsDBNull(reader.GetOrdinal("Description")) ? null : reader["Description"]?.ToString(),
                                    CreatedAt = reader["CreatedAt"],
                                    UpdatedAt = reader["UpdatedAt"]
                                });
                            }
                            return Ok(new { lists = list });
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatasý: " + ex.Message });
            }
        }

        [HttpGet("items")]
        public IActionResult GetListItems([FromQuery] string email, [FromQuery] int listId)
        {
            if (string.IsNullOrEmpty(email)) return BadRequest(new { mesaj = "Email gerekli." });
            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var chk = new MySqlCommand("SELECT COUNT(1) FROM KullaniciListeleri WHERE Id = @lid AND KullaniciId = @kid", conn))
                    {
                        chk.Parameters.AddWithValue("@lid", listId);
                        chk.Parameters.AddWithValue("@kid", kullId.Value);
                        var exists = Convert.ToInt32(chk.ExecuteScalar());
                        if (exists == 0) return BadRequest(new { mesaj = "Liste bulunamadý veya yetkisiz." });
                    }

                    using (var cmd = new MySqlCommand("SELECT Id, ExternalId, MediaType, Baslik, PosterUrl, Metadata, CreatedAt FROM ListeOgeleri WHERE ListeId = @lid ORDER BY CreatedAt DESC", conn))
                    {
                        cmd.Parameters.AddWithValue("@lid", listId);
                        using (var reader = cmd.ExecuteReader())
                        {
                            var items = new List<object>();
                            while (reader.Read())
                            {
                                items.Add(new {
                                    Id = Convert.ToInt32(reader["Id"]),
                                    ExternalId = reader.IsDBNull(reader.GetOrdinal("ExternalId")) ? null : reader["ExternalId"]?.ToString(),
                                    MediaType = reader.IsDBNull(reader.GetOrdinal("MediaType")) ? null : reader["MediaType"]?.ToString(),
                                    Baslik = reader["Baslik"]?.ToString(),
                                    PosterUrl = reader.IsDBNull(reader.GetOrdinal("PosterUrl")) ? null : reader["PosterUrl"]?.ToString(),
                                    Metadata = reader.IsDBNull(reader.GetOrdinal("Metadata")) ? null : reader["Metadata"]?.ToString(),
                                    CreatedAt = reader["CreatedAt"]
                                });
                            }
                            return Ok(new { items = items });
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Sunucu Hatasý: " + ex.Message });
            }
        }

        [HttpPost("create")]
        public IActionResult CreateList([FromBody] CreateListModel model)
        {
            try
            {
                Console.WriteLine($"[Lists.Create] Request received. Model => Email:'{model?.Email}', Name:'{model?.Name}', Description:'{model?.Description}'");
            }
            catch { /* ignore logging errors */ }

            if (model == null)
                return BadRequest(new { mesaj = "Geçersiz veri (body yok)." });

            if (string.IsNullOrWhiteSpace(model.Email))
                return BadRequest(new { mesaj = "Email gerekli." });

            if (string.IsNullOrWhiteSpace(model.Name))
                return BadRequest(new { mesaj = "Liste adý gerekli." });

            model.Name = model.Name.Trim();

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var cmd = new MySqlCommand("INSERT INTO KullaniciListeleri (KullaniciId, Name, Description) VALUES (@kid, @name, @desc); SELECT LAST_INSERT_ID();", conn))
                    {
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);
                        cmd.Parameters.AddWithValue("@name", model.Name);
                        cmd.Parameters.AddWithValue("@desc", string.IsNullOrEmpty(model.Description) ? (object)DBNull.Value : model.Description);
                        var inserted = cmd.ExecuteScalar();
                        return Ok(new { mesaj = "Liste oluþturuldu", Id = inserted });
                    }
                }
            }
            catch (MySqlException mex) when (mex.Number == 1062)
            {
                return BadRequest(new { mesaj = "Ayný isimde bir liste zaten mevcut." });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Lists.Create] Hata: {ex}");
                return StatusCode(500, new { mesaj = "Oluþturma hatasý: " + ex.Message });
            }
        }

        [HttpPost("add-item")]
        public IActionResult AddItem([FromBody] AddItemModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email)) return BadRequest(new { mesaj = "Geçersiz veri." });
            if (string.IsNullOrEmpty(model.Baslik)) return BadRequest(new { mesaj = "Baþlýk gerekli." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var chk = new MySqlCommand("SELECT COUNT(1) FROM KullaniciListeleri WHERE Id = @lid AND KullaniciId = @kid", conn))
                    {
                        chk.Parameters.AddWithValue("@lid", model.ListId);
                        chk.Parameters.AddWithValue("@kid", kullId.Value);
                        var exists = Convert.ToInt32(chk.ExecuteScalar());
                        if (exists == 0) return BadRequest(new { mesaj = "Liste bulunamadý veya yetkisiz." });
                    }

                    using (var cmd = new MySqlCommand(@"INSERT INTO ListeOgeleri (ListeId, ExternalId, MediaType, Baslik, PosterUrl, Metadata)
                        VALUES (@lid, @external, @media, @baslik, @poster, @metadata); SELECT LAST_INSERT_ID();", conn))
                    {
                        cmd.Parameters.AddWithValue("@lid", model.ListId);
                        cmd.Parameters.AddWithValue("@external", string.IsNullOrEmpty(model.ExternalId) ? (object)DBNull.Value : model.ExternalId);
                        cmd.Parameters.AddWithValue("@media", string.IsNullOrEmpty(model.MediaType) ? (object)DBNull.Value : model.MediaType);
                        cmd.Parameters.AddWithValue("@baslik", model.Baslik);
                        cmd.Parameters.AddWithValue("@poster", string.IsNullOrEmpty(model.PosterUrl) ? (object)DBNull.Value : model.PosterUrl);
                        cmd.Parameters.AddWithValue("@metadata", string.IsNullOrEmpty(model.Metadata) ? (object)DBNull.Value : model.Metadata);

                        var inserted = cmd.ExecuteScalar();
                        return Ok(new { mesaj = "Öðe eklendi", ItemId = inserted });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Ekleme hatasý: " + ex.Message });
            }
        }

        [HttpPost("remove-item")]
        public IActionResult RemoveItem([FromBody] RemoveItemModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email)) return BadRequest(new { mesaj = "Geçersiz veri." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var cmd = new MySqlCommand(@"DELETE lo FROM ListeOgeleri lo
                        INNER JOIN KullaniciListeleri kl ON lo.ListeId = kl.Id
                        WHERE lo.Id = @itemId AND lo.ListeId = @lid AND kl.KullaniciId = @kid", conn))
                    {
                        cmd.Parameters.AddWithValue("@itemId", model.ItemId);
                        cmd.Parameters.AddWithValue("@lid", model.ListId);
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);

                        int affected = cmd.ExecuteNonQuery();
                        if (affected == 0) return BadRequest(new { mesaj = "Öðe bulunamadý veya yetkisiz." });
                        return Ok(new { mesaj = "Öðe silindi", affected = affected });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Silme hatasý: " + ex.Message });
            }
        }

        [HttpPost("delete")]
        public IActionResult DeleteList([FromBody] DeleteListModel model)
        {
            if (model == null || string.IsNullOrEmpty(model.Email)) return BadRequest(new { mesaj = "Geçersiz veri." });

            try
            {
                string connString = _config.GetConnectionString("MyDatabaseConnection");
                using (var conn = new MySqlConnection(connString))
                {
                    conn.Open();
                    var kullId = GetKullaniciId(conn, model.Email);
                    if (kullId == null) return NotFound(new { mesaj = "Kullanýcý bulunamadý." });

                    using (var cmd = new MySqlCommand("DELETE FROM KullaniciListeleri WHERE Id = @lid AND KullaniciId = @kid", conn))
                    {
                        cmd.Parameters.AddWithValue("@lid", model.ListId);
                        cmd.Parameters.AddWithValue("@kid", kullId.Value);

                        int affected = cmd.ExecuteNonQuery();
                        if (affected == 0) return BadRequest(new { mesaj = "Liste bulunamadý veya yetkisiz." });
                        return Ok(new { mesaj = "Liste silindi", affected = affected });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mesaj = "Silme hatasý: " + ex.Message });
            }
        }
    }
}