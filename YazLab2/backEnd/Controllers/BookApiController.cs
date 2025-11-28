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
        
    }
}