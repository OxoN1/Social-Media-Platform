using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration; 
using System.Net.Http;
using System.Threading.Tasks;
using MySql.Data.MySqlClient;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MoviesController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly HttpClient _httpClient;

        public class LikeRequest
        {
            public required string Email { get; set; }
            public required string MovieId { get; set; }
            public bool IsLiked { get; set; }
        }
        public class CommentRequest
        {
            public required string Email { get; set; }
            public required string MovieId { get; set; }
            public required string Comment { get; set; }
        }

        public class RatingRequest
        {
            public required string Email { get; set; }
            public required string MovieId { get; set; }
            public double Rating { get; set; }
        }
        public MoviesController(IConfiguration config)
        {
            _config = config;
            _httpClient = new HttpClient(); // İnternete çıkış yapacak araç
        }

        [HttpGet("populer")]
        public async Task<IActionResult> GetPopulerFilmler()
        {
            string apiKey = _config["TMDB:ApiKey"] ?? "";

            if (string.IsNullOrEmpty(apiKey)) return BadRequest("API Anahtarı Yok!");

            string url = $"https://api.themoviedb.org/3/movie/popular?api_key={apiKey}&language=tr-TR&page=1";

            var response = await _httpClient.GetAsync(url);
            
            if (response.IsSuccessStatusCode)
            {
                var jsonString = await response.Content.ReadAsStringAsync();
                return Ok(jsonString);
            }
            
            return StatusCode((int)response.StatusCode, "TMDB Hatası");
        }

        [HttpGet("ara")]
        public async Task<IActionResult> FilmAra(
            [FromQuery] string sorgu,
            [FromQuery] string? genre = null,
            [FromQuery] int? year = null,
            [FromQuery] double? minRating = null)
        {
            string apiKey = _config["TMDB:ApiKey"] ?? "";
            string url = $"https://api.themoviedb.org/3/search/movie?api_key={apiKey}&query={sorgu}&language=tr-TR";
            
            // Yıl filtresi
            if (year.HasValue)
            {
                url += $"&year={year.Value}";
            }

            var response = await _httpClient.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                return Ok(json);
            }
            return StatusCode((int)response.StatusCode, "Hata");
        }

        // Yeni: film detay + kredi birleştiren endpoint
        [HttpGet("detay/{id}")]
        public async Task<IActionResult> FilmDetay(int id)
        {
            string apiKey = _config["TMDB:ApiKey"] ?? "";
            if (string.IsNullOrEmpty(apiKey)) return BadRequest("API Anahtarı Yok!");

            // Film detay
            string detailUrl = $"https://api.themoviedb.org/3/movie/{id}?api_key={apiKey}&language=tr-TR";
            // Film kredileri (cast & crew)
            string creditsUrl = $"https://api.themoviedb.org/3/movie/{id}/credits?api_key={apiKey}&language=tr-TR";

            var detailResp = await _httpClient.GetAsync(detailUrl);
            var creditsResp = await _httpClient.GetAsync(creditsUrl);

            if (!detailResp.IsSuccessStatusCode)
                return StatusCode((int)detailResp.StatusCode, "Detay alınamadı");

            if (!creditsResp.IsSuccessStatusCode)
                return StatusCode((int)creditsResp.StatusCode, "Kredi bilgisi alınamadı");

            var detailJson = await detailResp.Content.ReadAsStringAsync();
            var creditsJson = await creditsResp.Content.ReadAsStringAsync();

            // İki JSON'u tek JSON içinde döndürüyoruz: { "movie": ..., "credits": ... }
            var combined = $"{{\"movie\":{detailJson},\"credits\":{creditsJson}}}";

            return Content(combined, "application/json");
        }

        //Beğenme Fonksiyonu 
        [HttpPost("like")]
        public IActionResult LikeMovie([FromBody] LikeRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection") ?? "";
                using (var conn = new MySqlConnection(connStr))
                {
                    conn.Open();
                    
                    // Kullanıcı ID'sini email'den bul
                    var cmdUser = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email", conn);
                    cmdUser.Parameters.AddWithValue("@email", request.Email);
                    var userId = cmdUser.ExecuteScalar();
                    
                    if (userId == null)
                        return BadRequest(new { message = "Kullanıcı bulunamadı" });

                    if (request.IsLiked)
                    {
                        // Beğeni ekle
                        var cmdReaction = new MySqlCommand(@"
                            INSERT INTO Reaction (UserId, ContentType, ContentId, ReactionType) 
                            VALUES (@userId, 'movie', @contentId, 'like')
                            ON DUPLICATE KEY UPDATE ReactionType = 'like'
                        ", conn);
                        
                        cmdReaction.Parameters.AddWithValue("@userId", userId);
                        cmdReaction.Parameters.AddWithValue("@contentId", request.MovieId);
                        cmdReaction.ExecuteNonQuery();
                    }
                    else
                    {
                        // Beğeniyi kaldır
                        var cmdDelete = new MySqlCommand(@"
                            DELETE FROM Reaction 
                            WHERE UserId = @userId AND ContentType = 'movie' AND ContentId = @contentId
                        ", conn);
                        
                        cmdDelete.Parameters.AddWithValue("@userId", userId);
                        cmdDelete.Parameters.AddWithValue("@contentId", request.MovieId);
                        cmdDelete.ExecuteNonQuery();
                    }
                }
                
                return Ok(new { message = "Beğeni kaydedildi" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Hata: " + ex.Message });
            }
        }
    
        [HttpPost("comment")]
        public IActionResult CommentOnMovie([FromBody] CommentRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection") ?? "";
                using (var conn = new MySqlConnection(connStr))
                {
                    conn.Open();
                    
                    // Kullanıcı ID'sini email'den bul
                    var cmdUser = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email", conn);
                    cmdUser.Parameters.AddWithValue("@email", request.Email);
                    var userId = cmdUser.ExecuteScalar();
                    
                    if (userId == null)
                        return BadRequest(new { message = "Kullanıcı bulunamadı" });

                    // Yorum ekle
                    var cmdComment = new MySqlCommand(@"
                        INSERT INTO MediaComments (KullaniciId, MediaType, MediaId, Comment) 
                        VALUES (@userId, 'movie', @mediaId, @comment)
                    ", conn);
                    
                    cmdComment.Parameters.AddWithValue("@userId", userId);
                    cmdComment.Parameters.AddWithValue("@mediaId", request.MovieId);
                    cmdComment.Parameters.AddWithValue("@comment", request.Comment);
                    cmdComment.ExecuteNonQuery();
                }
                
                return Ok(new { message = "Yorum eklendi" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Hata: " + ex.Message });
            }
        }
        
        [HttpPost("rate")]
        public IActionResult RateMovie([FromBody] RatingRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection") ?? "";
                using (var conn = new MySqlConnection(connStr))
                {
                    conn.Open();
                    
                    // Kullanıcı ID'sini email'den bul
                    var cmdUser = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email", conn);
                    cmdUser.Parameters.AddWithValue("@email", request.Email);
                    var userId = cmdUser.ExecuteScalar();
                    
                    if (userId == null)
                        return BadRequest(new { message = "Kullanıcı bulunamadı" });

                    // Puan ekle veya güncelle
                    var cmdRating = new MySqlCommand(@"
                        INSERT INTO MediaRatings (KullaniciId, MediaType, MediaId, Rating) 
                        VALUES (@userId, 'movie', @mediaId, @rating)
                        ON DUPLICATE KEY UPDATE Rating = @rating, UpdatedAt = CURRENT_TIMESTAMP
                    ", conn);
                    
                    cmdRating.Parameters.AddWithValue("@userId", userId);
                    cmdRating.Parameters.AddWithValue("@mediaId", request.MovieId);
                    cmdRating.Parameters.AddWithValue("@rating", request.Rating);
                    cmdRating.ExecuteNonQuery();
                }
                
                return Ok(new { message = "Puan kaydedildi" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Hata: " + ex.Message });
            }
        }

        // Kullanıcının film için mevcut durumunu getir (beğeni ve puan)
        [HttpGet("{movieId}/user-status")]
        public IActionResult GetUserStatus([FromRoute] string movieId, [FromQuery] string email)
        {
            try
            {
                if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(movieId))
                    return Ok(new { isLiked = false, rating = 0 });

                string connStr = _config.GetConnectionString("MyDatabaseConnection") ?? "";
                if (string.IsNullOrEmpty(connStr))
                    return StatusCode(500, new { message = "Database bağlantı hatası" });

                using (var conn = new MySqlConnection(connStr))
                {
                    conn.Open();
                    
                    // Kullanıcı ID'sini email'den bul
                    var cmdUser = new MySqlCommand("SELECT Id FROM Kullanici WHERE Email = @email", conn);
                    cmdUser.Parameters.AddWithValue("@email", email);
                    var userId = cmdUser.ExecuteScalar();
                    
                    if (userId == null)
                        return Ok(new { isLiked = false, rating = 0 });

                    // Beğeni durumunu kontrol et
                    var cmdLike = new MySqlCommand(@"
                        SELECT COUNT(*) FROM Reaction 
                        WHERE UserId = @userId AND ContentType = 'movie' AND ContentId = @movieId
                    ", conn);
                    cmdLike.Parameters.AddWithValue("@userId", userId);
                    cmdLike.Parameters.AddWithValue("@movieId", movieId);
                    var likeCount = Convert.ToInt32(cmdLike.ExecuteScalar());

                    // Puan durumunu kontrol et
                    var cmdRating = new MySqlCommand(@"
                        SELECT Rating FROM MediaRatings 
                        WHERE KullaniciId = @userId AND MediaType = 'movie' AND MediaId = @movieId
                    ", conn);
                    cmdRating.Parameters.AddWithValue("@userId", userId);
                    cmdRating.Parameters.AddWithValue("@movieId", movieId);
                    var ratingResult = cmdRating.ExecuteScalar();
                    var rating = ratingResult != null ? Convert.ToDouble(ratingResult) : 0;

                    return Ok(new { isLiked = likeCount > 0, rating = rating });
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"GetUserStatus Error: {ex.Message}");
                return Ok(new { isLiked = false, rating = 0 });
            }
        }

        // Filmin tüm yorumlarını getir
        [HttpGet("{movieId}/comments")]
        public IActionResult GetComments([FromRoute] string movieId)
        {
            try
            {
                if (string.IsNullOrEmpty(movieId))
                    return Ok(new System.Collections.Generic.List<object>());

                string connStr = _config.GetConnectionString("MyDatabaseConnection") ?? "";
                if (string.IsNullOrEmpty(connStr))
                    return Ok(new System.Collections.Generic.List<object>());

                using (var conn = new MySqlConnection(connStr))
                {
                    conn.Open();
                    
                    var cmdComments = new MySqlCommand(@"
                        SELECT mc.Comment, mc.CreatedAt, k.Isim, k.Soyisim 
                        FROM MediaComments mc
                        INNER JOIN Kullanici k ON mc.KullaniciId = k.Id
                        WHERE mc.MediaType = 'movie' AND mc.MediaId = @movieId
                        ORDER BY mc.CreatedAt DESC
                    ", conn);
                    cmdComments.Parameters.AddWithValue("@movieId", movieId);

                    var comments = new System.Collections.Generic.List<object>();
                    using (var reader = cmdComments.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            comments.Add(new
                            {
                                comment = reader["Comment"].ToString(),
                                createdAt = reader["CreatedAt"].ToString(),
                                userName = $"{reader["Isim"]} {reader["Soyisim"]}"
                            });
                        }
                    }

                    return Ok(comments);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"GetComments Error: {ex.Message}");
                return Ok(new System.Collections.Generic.List<object>());
            }
        }
    }   
}