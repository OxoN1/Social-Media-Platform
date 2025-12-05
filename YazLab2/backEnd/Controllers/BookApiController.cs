using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Console;
using MySql.Data.MySqlClient;


namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class BooksController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly HttpClient _httpClient;

        public class LikeRequest
        {
            public string Email { get; set; }
            public string BookId { get; set; }
            public bool IsLiked { get; set; }
        }
        
        public class CommentRequest
        {
            public string Email { get; set; }
            public string BookId { get; set; }
            public string Comment { get; set; }
        }

        public class RatingRequest
        {
            public string Email { get; set; }
            public string BookId { get; set; }
            public double Rating { get; set; }
        }

        public BooksController(IConfiguration config)
        {
            _config = config;
            _httpClient = new HttpClient(); 
        }

        [HttpGet("populer")]
        public async Task<IActionResult> GetPopulerBooks()
        {
            string apiKey = _config["GoogleBooks:ApiKey"];
            string url = $"https://www.googleapis.com/books/v1/volumes?q=subject:fiction&orderBy=relevance&maxResults=30&key={apiKey}";

            var response = await _httpClient.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                return Ok(json);
            }
            return StatusCode((int)response.StatusCode, "Popüler kitaplar alınamadı");
        }

        [HttpGet("search")]
        public async Task<IActionResult> SearchBooks([FromQuery] string query)
        {
            string apiKey = _config["GoogleBooks:ApiKey"];
            string url = $"https://www.googleapis.com/books/v1/volumes?q={query}&key={apiKey}";

            var response = await _httpClient.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();

                return Ok(json);
            }
            return StatusCode((int)response.StatusCode, "Error fetching data from Google Books API");
        }
        [HttpGet("detail/{id}")]
        public async Task<IActionResult> GetBookDetail(string id)
        {
            // Senin config dosyan aynı, API anahtarın aynı
            string apiKey = _config["GoogleBooks:ApiKey"];
            
            // FARK BURADA: '?q=' yerine direkt '/{id}' kullanıyoruz
            string url = $"https://www.googleapis.com/books/v1/volumes/{id}?key={apiKey}";

            var response = await _httpClient.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                return Ok(json);
            }
            return StatusCode((int)response.StatusCode, "Kitap detayı bulunamadı.");
        }
        
        // Beğenme Fonksiyonu
        [HttpPost("like")]
        public IActionResult LikeBook([FromBody] LikeRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection");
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
                            VALUES (@userId, 'book', @contentId, 'like')
                            ON DUPLICATE KEY UPDATE ReactionType = 'like'
                        ", conn);
                        
                        cmdReaction.Parameters.AddWithValue("@userId", userId);
                        cmdReaction.Parameters.AddWithValue("@contentId", request.BookId);
                        cmdReaction.ExecuteNonQuery();
                    }
                    else
                    {
                        // Beğeniyi kaldır
                        var cmdDelete = new MySqlCommand(@"
                            DELETE FROM Reaction 
                            WHERE UserId = @userId AND ContentType = 'book' AND ContentId = @contentId
                        ", conn);
                        
                        cmdDelete.Parameters.AddWithValue("@userId", userId);
                        cmdDelete.Parameters.AddWithValue("@contentId", request.BookId);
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
        public IActionResult CommentBook([FromBody] CommentRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection");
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
                        VALUES (@userId, 'book', @mediaId, @comment)
                    ", conn);
                    
                    cmdComment.Parameters.AddWithValue("@userId", userId);
                    cmdComment.Parameters.AddWithValue("@mediaId", request.BookId);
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
        public IActionResult RateBook([FromBody] RatingRequest request)
        {
            try
            {
                string connStr = _config.GetConnectionString("MyDatabaseConnection");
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
                        VALUES (@userId, 'book', @mediaId, @rating)
                        ON DUPLICATE KEY UPDATE Rating = @rating, UpdatedAt = CURRENT_TIMESTAMP
                    ", conn);
                    
                    cmdRating.Parameters.AddWithValue("@userId", userId);
                    cmdRating.Parameters.AddWithValue("@mediaId", request.BookId);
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

        // Kullanıcının kitap için mevcut durumunu getir (beğeni ve puan)
        [HttpGet("{bookId}/user-status")]
        public IActionResult GetUserStatus([FromRoute] string bookId, [FromQuery] string email)
        {
            try
            {
                if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(bookId))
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
                        WHERE UserId = @userId AND ContentType = 'book' AND ContentId = @bookId
                    ", conn);
                    cmdLike.Parameters.AddWithValue("@userId", userId);
                    cmdLike.Parameters.AddWithValue("@bookId", bookId);
                    var likeCount = Convert.ToInt32(cmdLike.ExecuteScalar());

                    // Puan durumunu kontrol et
                    var cmdRating = new MySqlCommand(@"
                        SELECT Rating FROM MediaRatings 
                        WHERE KullaniciId = @userId AND MediaType = 'book' AND MediaId = @bookId
                    ", conn);
                    cmdRating.Parameters.AddWithValue("@userId", userId);
                    cmdRating.Parameters.AddWithValue("@bookId", bookId);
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

        // Kitabın tüm yorumlarını getir
        [HttpGet("{bookId}/comments")]
        public IActionResult GetComments([FromRoute] string bookId)
        {
            try
            {
                if (string.IsNullOrEmpty(bookId))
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
                        WHERE mc.MediaType = 'book' AND mc.MediaId = @bookId
                        ORDER BY mc.CreatedAt DESC
                    ", conn);
                    cmdComments.Parameters.AddWithValue("@bookId", bookId);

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