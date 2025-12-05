using Microsoft.AspNetCore.Mvc;
using System.Net.Http;
using System.Threading.Tasks;
using MySql.Data.MySqlClient;

[Route("api/[controller]")]
[ApiController]
public class AnimeController : ControllerBase
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;

    public class LikeRequest
    {
        public string Email { get; set; }
        public string AnimeId { get; set; }
        public bool IsLiked { get; set; }
    }
    
    public class CommentRequest
    {
        public string Email { get; set; }
        public string AnimeId { get; set; }
        public string Comment { get; set; }
    }

    public class RatingRequest
    {
        public string Email { get; set; }
        public string AnimeId { get; set; }
        public double Rating { get; set; }
    }

    public AnimeController(IHttpClientFactory httpClientFactory, IConfiguration config)
    {
        _httpClient = httpClientFactory.CreateClient();
        _config = config;
    }

    [HttpGet("populer")]
    public async Task<IActionResult> GetPopulerAnime()
    {
        string clientId = _config["MyAnimeList:ClientId"];
        string url = "https://api.myanimelist.net/v2/anime/ranking?ranking_type=all&limit=30";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("X-MAL-CLIENT-ID", clientId);

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            var json = await response.Content.ReadAsStringAsync();
            return Content(json, "application/json");
        }

        return StatusCode((int)response.StatusCode, "Popüler anime listesi alınamadı.");
    }

    [HttpGet("search")]
    public async Task<IActionResult> SearchAnime(string query)
    {
        string clientId = _config["MyAnimeList:ClientId"];
        
        // DÜZELTME 1: Boşlukları ve özel karakterleri (%, &, ?) URL formatına çeviriyoruz.
        string safeQuery = Uri.EscapeDataString(query);

        string url = $"https://api.myanimelist.net/v2/anime?q={safeQuery}&limit=30";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("X-MAL-CLIENT-ID", clientId);

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            var json = await response.Content.ReadAsStringAsync();
            
            // DÜZELTME 2: Boş ise standart bir boş JSON dönüyoruz
            if (string.IsNullOrEmpty(json)) 
            {
                return Content("{\"data\":[]}", "application/json");
            }
            
            // DÜZELTME 3: Elimizdeki string zaten JSON olduğu için "Content" olarak dönüyoruz.
            // Ok(json) yaparsan bazen string olarak algılanıp frontend'de hata yapabilir.
            return Content(json, "application/json");
        }

        return StatusCode((int)response.StatusCode, "Anime bulunamadı.");
    }
    
    [HttpGet("detail/{id}")]
    public async Task<IActionResult> GetAnimeDetail(int id)
    {
        string clientId = _config["MyAnimeList:ClientId"];
        
        // Buradaki fields listesi doğru, bir sorun yok.
        string url = $"https://api.myanimelist.net/v2/anime/{id}?fields=id,title,main_picture,alternative_titles,start_date,end_date,synopsis,mean,rank,popularity,num_list_users,num_scoring_users,nsfw,created_at,updated_at,media_type,status,genres,my_list_status,num_episodes,start_season,broadcast,source,average_episode_duration,rating,pictures,background,related_anime,related_manga,recommendations,studios,statistics";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("X-MAL-CLIENT-ID", clientId);

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            var json = await response.Content.ReadAsStringAsync();
            // Burada da Content kullanıyoruz garanti olsun diye
            return Content(json, "application/json");
        }
        return StatusCode((int)response.StatusCode, "Detay alınamadı.");
    }
    [HttpGet("recommendations")]
    public async Task<IActionResult> GetAnimeRecommendations()
    {
        string clientId = _config["MyAnimeList:ClientId"];
        string url = "https://api.myanimelist.net/v2/anime/ranking?ranking_type=all&limit=25";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("X-MAL-CLIENT-ID", clientId);

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            var json = await response.Content.ReadAsStringAsync();
            return Ok(json);
        }

        return StatusCode((int)response.StatusCode, "Öneriler alınamadı.");
    }

    // Beğenme Fonksiyonu
    [HttpPost("like")]
    public IActionResult LikeAnime([FromBody] LikeRequest request)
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
                        VALUES (@userId, 'anime', @contentId, 'like')
                        ON DUPLICATE KEY UPDATE ReactionType = 'like'
                    ", conn);
                    
                    cmdReaction.Parameters.AddWithValue("@userId", userId);
                    cmdReaction.Parameters.AddWithValue("@contentId", request.AnimeId);
                    cmdReaction.ExecuteNonQuery();
                }
                else
                {
                    // Beğeniyi kaldır
                    var cmdDelete = new MySqlCommand(@"
                        DELETE FROM Reaction 
                        WHERE UserId = @userId AND ContentType = 'anime' AND ContentId = @contentId
                    ", conn);
                    
                    cmdDelete.Parameters.AddWithValue("@userId", userId);
                    cmdDelete.Parameters.AddWithValue("@contentId", request.AnimeId);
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
    public IActionResult CommentAnime([FromBody] CommentRequest request)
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
                    VALUES (@userId, 'anime', @mediaId, @comment)
                ", conn);
                
                cmdComment.Parameters.AddWithValue("@userId", userId);
                cmdComment.Parameters.AddWithValue("@mediaId", request.AnimeId);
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
    public IActionResult RateAnime([FromBody] RatingRequest request)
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
                    VALUES (@userId, 'anime', @mediaId, @rating)
                    ON DUPLICATE KEY UPDATE Rating = @rating, UpdatedAt = CURRENT_TIMESTAMP
                ", conn);
                
                cmdRating.Parameters.AddWithValue("@userId", userId);
                cmdRating.Parameters.AddWithValue("@mediaId", request.AnimeId);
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

    // Kullanıcının anime için mevcut durumunu getir (beğeni ve puan)
    [HttpGet("{animeId}/user-status")]
    public IActionResult GetUserStatus([FromRoute] string animeId, [FromQuery] string email)
    {
        try
        {
            if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(animeId))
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
                    WHERE UserId = @userId AND ContentType = 'anime' AND ContentId = @animeId
                ", conn);
                cmdLike.Parameters.AddWithValue("@userId", userId);
                cmdLike.Parameters.AddWithValue("@animeId", animeId);
                var likeCount = Convert.ToInt32(cmdLike.ExecuteScalar());

                // Puan durumunu kontrol et
                var cmdRating = new MySqlCommand(@"
                    SELECT Rating FROM MediaRatings 
                    WHERE KullaniciId = @userId AND MediaType = 'anime' AND MediaId = @animeId
                ", conn);
                cmdRating.Parameters.AddWithValue("@userId", userId);
                cmdRating.Parameters.AddWithValue("@animeId", animeId);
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

    // Anime'nin tüm yorumlarını getir
    [HttpGet("{animeId}/comments")]
    public IActionResult GetComments([FromRoute] string animeId)
    {
        try
        {
            if (string.IsNullOrEmpty(animeId))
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
                    WHERE mc.MediaType = 'anime' AND mc.MediaId = @animeId
                    ORDER BY mc.CreatedAt DESC
                ", conn);
                cmdComments.Parameters.AddWithValue("@animeId", animeId);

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