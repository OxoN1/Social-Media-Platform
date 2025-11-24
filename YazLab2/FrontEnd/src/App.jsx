import { useState } from 'react'
import './App.css'

function App() {
  const [kullaniciAdi, setKullaniciAdi] = useState("")
  const [sifre, setSifre] = useState("")

  const girisYap = async () => {
    // 1. Gönderilecek paket
    const veri = {
      username: kullaniciAdi,
      password: sifre
    };

    console.log("İstek gönderiliyor...", veri); // Konsola bilgi yaz

    try {
      const adres = 'http://localhost:5000/api/auth/login';
      
      const cevap = await fetch(adres, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(veri)
      });

      // 3. Gelen cevabı kontrol et
      if (cevap.ok) {
        alert("BAŞARDIN! Giriş Başarılı 🎉");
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
        <label>Kullanıcı Adı:</label>
        <input 
          type="text" 
          placeholder="admin"
          onChange={(e) => setKullaniciAdi(e.target.value)} 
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
    </div>
  )
}

export default App