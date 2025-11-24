using Microsoft.AspNetCore.Mvc;

namespace YazLab2.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        // React'ten gelecek veri paketi
        public class LoginModel
        {
            public string Username { get; set; }
            public string Password { get; set; }
        }

        [HttpPost("login")]
        public IActionResult GirisYap([FromBody] LoginModel veri)
        {
            // Şimdilik basit kontrol (İlerde SQL ekleriz)
            if (veri.Username == "admin" && veri.Password == "12345")
            {
                return Ok(new { mesaj = "Giriş Başarılı!" });
            }
            else
            {
                return Unauthorized(new { mesaj = "Hatalı şifre!" });
            }
        }
    }
}