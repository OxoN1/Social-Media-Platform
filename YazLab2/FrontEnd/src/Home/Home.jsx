import React, { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Home.module.css'

function Home() {
  const navigate = useNavigate()
  
  const [username, setUsername] = useState(null)
  const [avatarBase64, setAvatarBase64] = useState(null)
  const [loading, setLoading] = useState(false);

  const [filmler, setFilmler] = useState([])
  const [aramaMetni, setAramaMetni] = useState("")
  const [oneriler, setOneriler] = useState([]) 

  const [aktifFiltre, setAktifFiltre] = useState("hepsi");
  const [kitaplar, setKitaplar] = useState([])

  const searchRef = useRef(null)
  const isSelection = useRef(false)

  const email = localStorage.getItem('userEmail') || null

  const filtreGuncelle = (tip) => {
    if (tip === "hepsi") {
        setAktifFiltre("hepsi");
    } else if (aktifFiltre === tip) {
        setAktifFiltre("hepsi");
    } else {
        setAktifFiltre(tip);
    }
  };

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
            // Film, kitap ve anime ara
            const [resMovies, resBooks, resAnime] = await Promise.all([
                fetch(`http://localhost:5000/api/movies/ara?sorgu=${aramaMetni}`),
                fetch(`http://localhost:5000/api/books/search?query=${aramaMetni}`),
                fetch(`http://localhost:5000/api/anime/search?query=${aramaMetni}`)
            ]);

            const dataMovies = await resMovies.json();
            const dataBooks = await resBooks.json();
            const dataAnime = await resAnime.json();

            // İlk 4 film, 3 kitap ve 3 anime al
            const movies = (dataMovies.results || []).slice(0, 4).map(m => ({ ...m, tur: 'film' }));
            const books = (dataBooks.items || []).slice(0, 3).map(b => ({ ...b, tur: 'kitap' }));
            const anime = (dataAnime.data || []).slice(0, 3).map(a => ({ ...a.node, tur: 'anime' }));

            setOneriler([...movies, ...books, ...anime]);
        } catch (err) { console.error(err); }
    }, 500);

    return () => clearTimeout(gecikme);
  }, [aramaMetni]);

  const veriHazirla = (item) => {
    const isBook = item.tur === 'kitap' || item.volumeInfo;
    const isAnime = item.tur === 'anime';
    
    if (isBook) {
        const info = item.volumeInfo || {};
        return {
            id: item.id, tur: 'kitap', baslik: info.title,
            resim: info.imageLinks?.thumbnail || "https://via.placeholder.com/200x300?text=Kitap",
            detay: info.authors ? info.authors[0] : "Yazar Bilinmiyor",
            puan: info.averageRating || "-"
        };
    } else if (isAnime) {
        return {
            id: item.id, tur: 'anime', baslik: item.title,
            resim: item.main_picture?.medium || item.main_picture?.large || "https://via.placeholder.com/200x300?text=Anime",
            detay: item.start_date ? item.start_date.split('-')[0] : "",
            puan: item.mean ? item.mean.toFixed(1) : "-"
        };
    } else {
        return {
            id: item.id, tur: 'film', baslik: item.title,
            resim: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : "https://via.placeholder.com/200x300?text=Film",
            detay: item.release_date ? item.release_date.split('-')[0] : "",
            puan: item.vote_average ? item.vote_average.toFixed(1) : "-"
        };
    }
  };

  const aramaYap = async (e) => {
    e.preventDefault(); 
    if (!aramaMetni) return;

    let birlesikSonuclar = [];

    try {     
        const filmIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "film") 
            ? fetch(`http://localhost:5000/api/movies/ara?sorgu=${aramaMetni}`).then(res => res.json()) 
            : Promise.resolve(null);

        const kitapIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "kitap")
            ? fetch(`http://localhost:5000/api/books/search?query=${aramaMetni}`).then(res => res.json())
            : Promise.resolve(null);

        const animeIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "anime")
            ? fetch(`http://localhost:5000/api/anime/search?query=${aramaMetni}`).then(res => res.json())
            : Promise.resolve(null);

        const [filmData, kitapData, animeData] = await Promise.all([filmIstegi, kitapIstegi, animeIstegi]);
        

        if (filmData && filmData.results) {
            birlesikSonuclar.push(...filmData.results.map(item => ({ ...item, tur: 'film' })));
        }

        if (kitapData && kitapData.items) {
            birlesikSonuclar.push(...kitapData.items.map (item => ({ ...item, tur: 'kitap' })));
        }

        if (animeData && animeData.data) {
            birlesikSonuclar.push(...animeData.data.map(item => ({ ...item.node, tur: 'anime' })));
        }

        setFilmler(birlesikSonuclar); 

    } catch (error) {
        console.error("Hata:", error);
    }
  };

  const oneriSec = (item) => {
      isSelection.current = true;
      
      if (item.tur === 'film') {
          setAramaMetni(item.title);
          setFilmler([item]);
      } else if (item.tur === 'anime') {
          setAramaMetni(item.title);
          setFilmler([item]);
      } else {
          // Kitap başlığı genellikle volumeInfo içindedir
          const title = item.volumeInfo?.title || item.title;
          setAramaMetni(title);
          setFilmler([item]);
      }
      setOneriler([]);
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
            {/* ARAMA GRUBU */}
            <div className={styles.searchGroup} ref={searchRef}>
                <form onSubmit={aramaYap} className={styles.searchBox}>
                    <input 
                        type="text" 
                        autoComplete="off" 
                        placeholder="Ne arıyorsunuz?" 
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
                        {oneriler.map((item) => {
                            const isMovie = item.tur === 'film';
                            const isAnime = item.tur === 'anime';
                            const isBook = item.tur === 'kitap';
                            
                            const title = isMovie ? item.title : 
                                         isAnime ? item.title : 
                                         (item.volumeInfo?.title || "Kitap");
                            
                            const img = isMovie 
                                ? (item.poster_path ? `https://image.tmdb.org/t/p/w92${item.poster_path}` : "https://via.placeholder.com/40x60")
                                : isAnime 
                                ? (item.main_picture?.medium || "https://via.placeholder.com/40x60")
                                : (item.volumeInfo?.imageLinks?.thumbnail || "https://via.placeholder.com/40x60");
                            
                            const year = isMovie
                                ? (item.release_date ? item.release_date.split('-')[0] : "")
                                : isAnime
                                ? (item.start_date ? item.start_date.split('-')[0] : "")
                                : (item.volumeInfo?.publishedDate ? item.volumeInfo.publishedDate.split('-')[0] : "");

                            const typeLabel = isMovie ? "Film" : isAnime ? "Anime" : "Kitap";

                            return (
                                <div key={`${item.tur}-${item.id}`} className={styles.suggestionItem} onClick={() => oneriSec(item)}>
                                    <img src={img} alt={title} className={styles.suggestionImg} />
                                    <div className={styles.suggestionInfo}>
                                        <span className={styles.suggestionTitle}>{title}</span>
                                        <span className={styles.suggestionYear}>
                                            {typeLabel} • {year}
                                            {isMovie && item.vote_average ? ` • ${item.vote_average.toFixed(1)}` : ""}
                                            {isAnime && item.mean ? ` • ${item.mean.toFixed(1)}` : ""}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            <div className={styles.filterButtons}>
                <button 
                    className={`${styles.filterBtn} ${aktifFiltre === "hepsi" ? styles.active : ""}`}
                    onClick={() => filtreGuncelle("hepsi")}>Hepsi</button>
                <button 
                    className={`${styles.filterBtn} ${aktifFiltre === "film" ? styles.active : ""}`}
                    onClick={() => filtreGuncelle("film")}>Filmler</button>
                <button 
                    className={`${styles.filterBtn} ${aktifFiltre === "kitap" ? styles.active : ""}`}
                    onClick={() => filtreGuncelle("kitap")}>Kitaplar</button>
                <button 
                    className={`${styles.filterBtn} ${aktifFiltre === "anime" ? styles.active : ""}`}
                    onClick={() => filtreGuncelle("anime")}>Animeler</button>
            </div>
        </div>

        {/* FİLMLER, KİTAPLAR VE ANİMELER */}
        <div className={styles.filmGrid}>
            {filmler.length > 0 ? (
                filmler.map((item) => {
                    const isBook = item.tur === 'kitap';
                    const isAnime = item.tur === 'anime';
                    const isMovie = item.tur === 'film';
                    
                    const title = isBook ? item.volumeInfo?.title : item.title;
                    const image = isBook 
                        ? (item.volumeInfo?.imageLinks?.thumbnail || "https://via.placeholder.com/200x300?text=Kitap")
                        : isAnime
                        ? (item.main_picture?.medium || item.main_picture?.large || "https://via.placeholder.com/200x300?text=Anime")
                        : (item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : "https://via.placeholder.com/200x300?text=Film");
                    
                    const handleClick = () => {
                        if (isBook) navigate(`/book/${item.id}`);
                        else if (isAnime) navigate(`/anime/${item.id}`);
                        else navigate(`/movie/${item.id}`);
                    };
                    
                    return (
                        <div key={`${item.tur}-${item.id}`} 
                             className={`${styles.filmCard} ${isBook ? styles.bookCard : ''} ${isAnime ? styles.animeCard : ''}`} 
                             onClick={handleClick}>
                            <img src={image} alt={title} />
                            <div className={styles.filmInfo}>
                                <h3>{title}</h3>
                                <span className={`${styles.puan} ${isBook ? styles.kitap : isAnime ? styles.anime : (item.vote_average >= 7 ? styles.iyi : styles.orta)}`}>
                                    {isBook ? "Kitap" : 
                                     isAnime ? (item.mean ? item.mean.toFixed(1) : "Anime") : 
                                     (item.vote_average ? item.vote_average.toFixed(1) : "-")}
                                </span>
                            </div>
                        </div>
                    );
                })
            ) : (
                <div style={{marginTop:"100px", textAlign:"center", color:"#666"}}>
                </div>
            )}
        </div>

      </main>
    </div>
  )
}

export default Home