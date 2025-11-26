using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration; 
using System.Net.Http;
using System.Threading.Tasks;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MoviesController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly HttpClient _httpClient;

        public MoviesController(IConfiguration config)
        {
            _config = config;
            _httpClient = new HttpClient(); // İnternete çıkış yapacak araç
        }

        [HttpGet("populer")]
        public async Task<IActionResult> GetPopulerFilmler()
        {
            // 1. Anahtarı JSON'dan al
            string apiKey = _config["TMDB:ApiKey"];

            if (string.IsNullOrEmpty(apiKey)) return BadRequest("API Anahtarı Yok!");

            // 2. TMDB Adresi (Türkçe ve Popüler Filmler)
            string url = $"https://api.themoviedb.org/3/movie/popular?api_key={apiKey}&language=tr-TR&page=1";

            // 3. İsteği At ve Cevabı React'e Gönder
            var response = await _httpClient.GetAsync(url);
            
            if (response.IsSuccessStatusCode)
            {
                var jsonString = await response.Content.ReadAsStringAsync();
                return Ok(jsonString); // JSON verisini olduğu gibi React'e fırlatıyoruz
            }
            
            return StatusCode((int)response.StatusCode, "TMDB Hatası");
        }
        [HttpGet("ara")]
        public async Task<IActionResult> FilmAra([FromQuery] string sorgu)
        {
            string apiKey = _config["TMDB:ApiKey"];
            string url = $"https://api.themoviedb.org/3/search/movie?api_key={apiKey}&query={sorgu}&language=tr-TR";

            var response = await _httpClient.GetAsync(url);
            if (response.IsSuccessStatusCode)
            {
                var json = await response.Content.ReadAsStringAsync();
                return Ok(json);
            }
            return StatusCode((int)response.StatusCode, "Hata");
        }
    }
}