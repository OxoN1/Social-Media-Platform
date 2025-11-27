import React, { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Home.module.css'

function Home() {
  const navigate = useNavigate()
  
  const [username, setUsername] = useState(null)
  const [avatarBase64, setAvatarBase64] = useState(null)
  const [loading, setLoading] = useState(true)
  
  const [filmler, setFilmler] = useState([])
  const [aramaMetni, setAramaMetni] = useState("")
  const [oneriler, setOneriler] = useState([]) // ÖNERİ STATE'İ

  const searchRef = useRef(null)
  const isSelection = useRef(false)

  const email = localStorage.getItem('userEmail') || null

  const extractBase64 = (val) => {
    if (!val) return null
    if (typeof val !== 'string') return null
    // Eğer tam data URL geldiyse "data:image/png;base64,AAA..." kısmından base64 kısmını al
    if (val.startsWith('data:')) {
      const parts = val.split(',')
      return parts[1] || null
    }
    return val
  }

  // --- PROFİL ÇEKME ---
  useEffect(() => {
    if (!email) { navigate('/'); return }
    const fetchProfile = async () => {
      setLoading(true)
      try {
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`)
        if (!res.ok) { setUsername(null); setAvatarBase64(null); return }
        const data = await res.json()
        const raw = data.kullanici || data || {}

        // İsim ve Resim Eşleştirme (farklı alan adlarını destekle)
        setUsername(raw.KullaniciAdi || raw.kullaniciAdi || raw.username || "Kullanıcı")

        const possibleAvatar =
          raw.ProfilResmiBase64 ||
          raw.profilResmiBase64 ||
          raw.profilResmi ||
          raw.ProfilResmi ||
          null

        setAvatarBase64(extractBase64(possibleAvatar))
      } catch (err) { console.error(err) } 
      finally { setLoading(false) }
    }
    fetchProfile()
  }, [email, navigate])

  // --- DIŞARI TIKLAMA ---
  useEffect(() => {
    const disariTiklandi = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOneriler([]);
      }
    };
    document.addEventListener("mousedown", disariTiklandi);
    return () => document.removeEventListener("mousedown", disariTiklandi);
  }, []);

  // --- CANLI ARAMA (ÖNERİLER) ---
  useEffect(() => {
    if (isSelection.current) { isSelection.current = false; return; }
    
    if (aramaMetni.length < 2) {
        setOneriler([]);
        return;
    }

    const gecikme = setTimeout(async () => {
        try {
            const cevap = await fetch(`http://localhost:5000/api/movies/ara?sorgu=${aramaMetni}`);
            const veri = await cevap.json();
            // İlk 5 sonucu öneriye koy
            setOneriler(veri.results ? veri.results.slice(0, 5) : []);
        } catch (err) { console.error(err); }
    }, 500);

    return () => clearTimeout(gecikme);
  }, [aramaMetni]);

  // --- ANA ARAMA ---
  const filmAra = async (e) => {
    if(e) e.preventDefault(); 
    if(!aramaMetni.trim()) { alert("Lütfen bir film adı yazın!"); return; }
    setOneriler([]); // Kutuyu kapat

    try {
        const cevap = await fetch(`http://localhost:5000/api/movies/ara?sorgu=${aramaMetni}`);
        const veri = await cevap.json();
        setFilmler(veri.results || []);
    } catch (err) { console.error(err); }
  };

  // --- ÖNERİ SEÇME ---
  const oneriSec = (film) => {
      isSelection.current = true; // Seçim bayrağını kaldır
      setAramaMetni(film.title);
      setFilmler([film]); // Ana listeye filmi koy
      setOneriler([]); // Kutuyu kapat
  }

  const cikisYap = () => {
    localStorage.removeItem('token'); localStorage.removeItem('userEmail');
    navigate('/');
  }

  const displayName = username || email || 'Kullanıcı'

  return (
    <div className={styles.pageWrapper}>
      
      {/* PROFİL */}
      <div className={styles.floatingProfile}>
        <div className={styles.profile} onClick={() => navigate('/profile')}>
          <div className={styles.avatar}>
            {avatarBase64 ? 
              <img src={`data:image/png;base64,${avatarBase64}`} alt="Profil" /> : 
              <span style={{color:"white", fontWeight:"bold"}}>{displayName.charAt(0).toUpperCase()}</span>
            }
          </div>
          <div className={styles.profileName}>{displayName}</div>
        </div>
        <button className={styles.logoutBtn} onClick={cikisYap}>Çıkış</button>
      </div>

      <main className={styles.main}>
        
        <div className={styles.searchContainer}>
            <div className={styles.headerTitle}>
                <h1>Sinema Dünyası</h1>
            </div>

            {/* ARAMA GRUBU */}
            <div className={styles.searchGroup} ref={searchRef}>
                <form onSubmit={filmAra} className={styles.searchBox}>
                    <input 
                        type="text" 
                        autoComplete="off" 
                        placeholder="Hangi filmi arıyorsunuz?" 
                        value={aramaMetni}
                        onChange={(e) => setAramaMetni(e.target.value)}
                    />
                    <button type="submit" title="Ara">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                    </button>
                </form>

                {/* ÖNERİ KUTUSU */}
                {oneriler.length > 0 && (
                    <div className={styles.suggestionsBox}>
                        {oneriler.map((film) => (
                            <div key={film.id} className={styles.suggestionItem} onClick={() => oneriSec(film)}>
                                <img 
                                    src={film.poster_path ? `https://image.tmdb.org/t/p/w92${film.poster_path}` : "https://via.placeholder.com/40x60"} 
                                    alt={film.title} 
                                    className={styles.suggestionImg}
                                />
                                <div className={styles.suggestionInfo}>
                                    <span className={styles.suggestionTitle}>{film.title}</span>
                                    <span className={styles.suggestionYear}>
                                        {film.release_date ? film.release_date.split('-')[0] : ""} 
                                        {film.vote_average ? ` • ${film.vote_average.toFixed(1)}` : ""}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

        {/* FİLMLER */}
        <div className={styles.filmGrid}>
            {filmler.length > 0 ? (
                filmler.map((film) => (
                    <div key={film.id} className={styles.filmCard} onClick={() => navigate(`/movie/${film.id}`)}>
                        <img 
                            src={film.poster_path ? `https://image.tmdb.org/t/p/w500${film.poster_path}` : "https://via.placeholder.com/200x300?text=Resim+Yok"} 
                            alt={film.title} 
                        />
                        <div className={styles.filmInfo}>
                            <h3>{film.title}</h3>
                            <span className={`${styles.puan} ${film.vote_average >= 7 ? styles.iyi : styles.orta}`}>
                                {film.vote_average ? film.vote_average.toFixed(1) : "-"}
                            </span>
                        </div>
                    </div>
                ))
            ) : (
                <div style={{marginTop:"100px", textAlign:"center", color:"#666"}}>
                    <h3>Film Ara</h3>
                    <p>Yazmaya başlayın...</p>
                </div>
            )}
        </div>

      </main>
    </div>
  )
}

export default Home