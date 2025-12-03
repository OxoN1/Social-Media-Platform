using Microsoft.AspNetCore.Mvc;
using System.Net.Http;
using System.Threading.Tasks;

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
        Console.WriteLine("GELEN VERİ:");
        Console.WriteLine($"Email: {request.Email}, AnimeId: {request.AnimeId}, IsLiked: {request.IsLiked}");

        return Ok(new { message = "OK" });
    }

    [HttpPost("comment")]
    public IActionResult CommentAnime([FromBody] CommentRequest request)
    {
        Console.WriteLine("GELEN YORUM VERİSİ:");
        Console.WriteLine($"Email: {request.Email}, AnimeId: {request.AnimeId}, Comment: {request.Comment}");

        return Ok(new { message = "Yorum alındı" });
    }
    
    [HttpPost("rate")]
    public IActionResult RateAnime([FromBody] RatingRequest request)
    {
        Console.WriteLine("GELEN PUAN VERİSİ:");
        Console.WriteLine($"Email: {request.Email}, AnimeId: {request.AnimeId}, Rating: {request.Rating}");

        return Ok(new { message = "Puan alındı" });
    }
}