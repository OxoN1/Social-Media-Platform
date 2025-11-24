import { useState } from 'react'
import './App.css' 
import { Link } from 'react-router-dom' // Kayıt sayfasına yönlendirme için

// 2. FONKSİYON ADI BÜYÜK HARFLE BAŞLAMALI (Login)
function Login() {
  const [email, setEmail] = useState("")
  const [sifre, setSifre] = useState("")

  const girisYap = async () => {
    const veri = {
      email: email,
      password: sifre
    };

    console.log("İstek gönderiliyor...", veri);

    try {
      const adres = 'http://localhost:5000/api/auth/login';
      
      const cevap = await fetch(adres, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(veri)
      });

      if (cevap.ok) {
        alert("BAŞARDIN! Giriş Başarılı 🎉");
        // Başarılı olursa ne olacağını buraya yazabilirsin
      } else {
        alert("HATA: Kullanıcı adı veya şifre yanlış!");
      }

    } catch (error) {
      console.error("Hata detayı:", error);
      alert("SUNUCUYA BAĞLANILAMADI! C# projesi çalışıyor mu?");
    }
  }

  return (
    <div className="ana-kutu">
      <h1>Giriş Yap</h1>
      
      <div className="form-elemani">
        <label>Email:</label>
        <input 
          type="text" 
          placeholder="admin@example.com"
          onChange={(e) => setEmail(e.target.value)} 
        />
      </div>

      <div className="form-elemani">
        <label>Şifre:</label>
        <input 
          type="password" 
          placeholder="12345"
          onChange={(e) => setSifre(e.target.value)} 
        />
      </div>

      <button className="giris-butonu" onClick={girisYap}>Giriş Yap</button>

      <p style={{ marginTop: '15px' }}>
        Hesabın yok mu? <Link to="/register" style={{ fontWeight: 'bold' }}>Kayit Ol</Link>
      </p>
      <p style={{marginTop:'15px'}}>
        Şifremi unuttum! <Link to="/forgot_password" style={{ fontWeight: 'bold' }}>Şifre Sifirlama</Link>
      </p>
    </div>
  )
}

export default Login