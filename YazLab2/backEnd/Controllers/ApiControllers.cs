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
            string apiKey = _config["TMDB:ApiKey"];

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

        // Yeni: film detay + kredi birleştiren endpoint
        [HttpGet("detay/{id}")]
        public async Task<IActionResult> FilmDetay(int id)
        {
            string apiKey = _config["TMDB:ApiKey"];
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
    }
}