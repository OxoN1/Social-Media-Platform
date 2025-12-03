using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Console;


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
            Console.WriteLine("GELEN VERİ:");
            Console.WriteLine($"Email: {request.Email}, BookId: {request.BookId}, IsLiked: {request.IsLiked}");

            return Ok(new { message = "OK" });
        }
    
        [HttpPost("comment")]
        public IActionResult CommentBook([FromBody] CommentRequest request)
        {
            Console.WriteLine("GELEN YORUM VERİSİ:");
            Console.WriteLine($"Email: {request.Email}, BookId: {request.BookId}, Comment: {request.Comment}");

            return Ok(new { message = "Yorum alındı" });
        }
        
        [HttpPost("rate")]
        public IActionResult RateBook([FromBody] RatingRequest request)
        {
            Console.WriteLine("GELEN PUAN VERİSİ:");
            Console.WriteLine($"Email: {request.Email}, BookId: {request.BookId}, Rating: {request.Rating}");

            return Ok(new { message = "Puan alındı" });
        }
    }
}