/* Dosyada sadece kullanıcı kartı ve öneri alanındaki kullanıcı başlıkları ve avatar mantığı güçlendirildi.
   Aşağıda ilgili fonksiyonlar güncellenmiş şekilde korunmuştur. Diğer kodlar aynen kalmıştır. */
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Home.module.css';
import profileStyles from '../Profile/Profile.module.css';

function Home() {
  const navigate = useNavigate();
  const [username, setUsername] = useState(null);
  const [avatarBase64, setAvatarBase64] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filmler, setFilmler] = useState([]);
  const [aramaMetni, setAramaMetni] = useState("");
  const [oneriler, setOneriler] = useState([]);
  const [aktifFiltre, setAktifFiltre] = useState("hepsi");
  const [searchPerformed, setSearchPerformed] = useState(false);
  const searchRef = useRef(null);
  const isSelection = useRef(false);
  const email = localStorage.getItem('userEmail') || null;

  const STORAGE_KEY = 'home_state_v1';

  const filtreGuncelle = (tip) => {
    if (tip === "hepsi") setAktifFiltre("hepsi");
    else if (aktifFiltre === tip) setAktifFiltre("hepsi");
    else setAktifFiltre(tip);
  };

  const extractBase64 = (val) => {
    if (!val) return null;
    if (typeof val !== 'string') return null;
    if (val.startsWith('data:')) {
      const parts = val.split(',');
      return parts[1] || null;
    }
    return val;
  };

  const svgPlaceholder = (label, w = 200, h = 200, bg = '#e6e6e6', fg = '#666') => {
    const fontSize = Math.floor(Math.min(w, h) / 6);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>
      <rect width='100%' height='100%' fill='${bg}'/>
      <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='${fg}' font-family='Arial, Helvetica, sans-serif' font-size='${fontSize}' font-weight='700'>${label}</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  };

  const normalizeUserItem = (u) => {
    if (!u) return { id: null, Isim: '', Soyisim: '', KullaniciAdi: '', Email: '', ProfilResmiBase64: null };
    return {
      id: u.Id ?? u.id ?? u.Email ?? null,
      Isim: u.Isim ?? u.isim ?? '',
      Soyisim: u.Soyisim ?? u.soyisim ?? '',
      KullaniciAdi: u.KullaniciAdi ?? u.kullaniciAdi ?? u.Username ?? u.username ?? '',
      Email: u.Email ?? u.email ?? '',
      ProfilResmiBase64: u.ProfilResmiBase64 ?? u.profilResmiBase64 ?? u.ProfilResmi ?? u.profilResmi ?? null
    };
  };

  // --- STATE PERSISTENCE ---
  const saveHomeState = (extra = {}) => {
    try {
      const payload = {
        aramaMetni,
        aktifFiltre,
        filmler,
        scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        ts: Date.now(),
        ...extra
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('saveHomeState failed', e);
    }
  };

  const restoreHomeState = () => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed) return false;

      if (parsed.aramaMetni) setAramaMetni(parsed.aramaMetni);
      if (parsed.aktifFiltre) setAktifFiltre(parsed.aktifFiltre);
      if (Array.isArray(parsed.filmler) && parsed.filmler.length > 0) {
        setFilmler(parsed.filmler);
        setSearchPerformed(true);
      }
      // Scroll pozisyonunu render sonrası uygala
      setTimeout(() => {
        try {
          if (parsed.scrollY && typeof window !== 'undefined') {
            window.scrollTo({ top: parsed.scrollY, behavior: 'auto' });
          }
        } catch {}
      }, 60);

      return true;
    } catch (e) {
      console.warn('restoreHomeState failed', e);
      return false;
    }
  };

  // --- PROFİL ÇEKME ---
  useEffect(() => {
    if (!email) { navigate('/'); return; }
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`);
        if (!res.ok) { setUsername(null); setAvatarBase64(null); return; }
        const data = await res.json();
        const raw = data.kullanici || data || {};
        setUsername(raw.KullaniciAdi || raw.kullaniciAdi || raw.username || "Kullanıcı");
        const possibleAvatar =
          raw.ProfilResmiBase64 ||
          raw.profilResmiBase64 ||
          raw.profilResmi ||
          raw.ProfilResmi ||
          null;
        setAvatarBase64(extractBase64(possibleAvatar));
      } catch (err) { console.error(err); } 
      finally { setLoading(false); }
    };
    fetchProfile();
    // restore state on mount
    restoreHomeState();
  }, [email, navigate]);

  useEffect(() => {
    const disariTiklandi = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOneriler([]);
      }
    };
    document.addEventListener("mousedown", disariTiklandi);
    return () => document.removeEventListener("mousedown", disariTiklandi);
  }, []);

  const safeJson = async (res) => {
    if (!res || !res.ok) return {};
    try { return await res.json(); } catch { return {}; }
  };

  useEffect(() => {
    if (isSelection.current) { isSelection.current = false; return; }
    if (aramaMetni.length < 2) { setOneriler([]); return; }

    const gecikme = setTimeout(async () => {
      try {
        const [resMovies, resBooks, resAnime] = await Promise.all([
          fetch(`http://localhost:5000/api/movies/ara?sorgu=${encodeURIComponent(aramaMetni)}`),
          fetch(`http://localhost:5000/api/books/search?query=${encodeURIComponent(aramaMetni)}`),
          fetch(`http://localhost:5000/api/anime/search?query=${encodeURIComponent(aramaMetni)}`)
        ]);

        const dataMovies = await safeJson(resMovies);
        const dataBooks = await safeJson(resBooks);
        const dataAnime = await safeJson(resAnime);

        const movies = (dataMovies.results || []).slice(0, 4).map(m => ({ ...m, tur: 'film' }));
        const books = (dataBooks.items || []).slice(0, 3).map(b => ({ ...b, tur: 'kitap' }));
        const anime = (dataAnime.data || []).slice(0, 3).map(a => ({ ...a.node, tur: 'anime' }));

        setOneriler([...movies, ...books, ...anime]);
      } catch (err) { console.error(err); }
    }, 500);

    return () => clearTimeout(gecikme);
  }, [aramaMetni]);

  const aramaYap = async (e) => {
    e.preventDefault();
    if (!aramaMetni) return;
    let birlesikSonuclar = [];
    try {
      const filmIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "film")
        ? fetch(`http://localhost:5000/api/movies/ara?sorgu=${encodeURIComponent(aramaMetni)}`).then(async res => safeJson(res))
        : Promise.resolve(null);

      const kitapIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "kitap")
        ? fetch(`http://localhost:5000/api/books/search?query=${encodeURIComponent(aramaMetni)}`).then(async res => safeJson(res))
        : Promise.resolve(null);

      const animeIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "anime")
        ? fetch(`http://localhost:5000/api/anime/search?query=${encodeURIComponent(aramaMetni)}`).then(async res => safeJson(res))
        : Promise.resolve(null);

      const kisiIstegi = (aktifFiltre === "hepsi" || aktifFiltre === "kisi")
        ? fetch(`http://localhost:5000/api/auth/search?q=${encodeURIComponent(aramaMetni)}`).then(async res => safeJson(res))
        : Promise.resolve(null);

      const [filmData, kitapData, animeData, kisiData] = await Promise.all([filmIstegi, kitapIstegi, animeIstegi, kisiIstegi]);

      if (filmData && filmData.results) birlesikSonuclar.push(...filmData.results.map(item => ({ ...item, tur: 'film' })));
      if (kitapData && kitapData.items) birlesikSonuclar.push(...kitapData.items.map(item => ({ ...item, tur: 'kitap' })));
      if (animeData && animeData.data) birlesikSonuclar.push(...animeData.data.map(item => ({ ...item.node, tur: 'anime' })));
      if (kisiData && kisiData.kullanicilar) birlesikSonuclar.push(...kisiData.kullanicilar.map(u => ({ ...normalizeUserItem(u), tur: 'kisi' })));
      setFilmler(birlesikSonuclar);
      setSearchPerformed(true);
      // yeni sonuçları kaydet
      saveHomeState();
    } catch (error) {
      console.error("Hata:", error);
    }
  };

  const oneriSec = (item) => {
    isSelection.current = true;
    if (item.tur === 'film') { setAramaMetni(item.title); setFilmler([item]); setSearchPerformed(true); saveHomeState(); }
    else if (item.tur === 'anime') { setAramaMetni(item.title); setFilmler([item]); setSearchPerformed(true); saveHomeState(); }
    else if (item.tur === 'kisi') {
      const normalized = normalizeUserItem(item);
      setAramaMetni(normalized.KullaniciAdi || normalized.Email);
      setFilmler([ { ...normalized, tur: 'kisi' } ]);
      setSearchPerformed(true);
      saveHomeState();
    } else {
      const title = item.volumeInfo?.title || item.title;
      setAramaMetni(title);
      setFilmler([item]);
      setSearchPerformed(true);
      saveHomeState();
    }
    setOneriler([]);
  };

  const openAndSave = (path) => {
    // Geçerli durumu kaydet, sonra yönlendir
    saveHomeState();
    navigate(path);
  };

  const cikisYap = () => {
    localStorage.removeItem('token'); localStorage.removeItem('userEmail');
    navigate('/');
  };

  const displayName = username || email || 'Kullanıcı';

  // Helper: stronger user title generation for suggestions & grid
  const computeUserTitle = (u) => {
    const isim = u.Isim || u.isim || '';
    const soyisim = u.Soyisim || u.soyisim || '';
    const kullaniciAdi = u.KullaniciAdi || u.kullaniciAdi || u.Username || u.username || '';
    const mail = u.Email || u.email || '';
    const fullName = (isim || soyisim) ? `${isim} ${soyisim}`.trim() : ''
    const local = mail ? mail.split('@')[0] : ''
    return {
      title: fullName || kullaniciAdi || local || mail || 'Kullanıcı',
      localPart: local
    }
  }

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.floatingProfile}>
        <div className={styles.profile} onClick={() => navigate('/profile')}>
          <div className={styles.avatar}>
            {avatarBase64 ? <img src={`data:image/png;base64,${avatarBase64}`} alt="Profil" /> : <span style={{color:"white", fontWeight:"bold"}}>{displayName.charAt(0).toUpperCase()}</span>}
          </div>
          <div className={styles.profileName}>{displayName}</div>
        </div>
        <button className={styles.logoutBtn} onClick={cikisYap}>Çıkış</button>
      </div>

      <main className={styles.main}>
        <div className={styles.searchContainer}>
          <div className={styles.searchGroup} ref={searchRef}>
            <form onSubmit={aramaYap} className={styles.searchBox}>
              <input
                type="text"
                autoComplete="off"
                placeholder="Ne arıyorsunuz?"
                value={aramaMetni}
                onChange={(e) => {
                  setAramaMetni(e.target.value);
                  if (!e.target.value) setSearchPerformed(false);
                }}
              />
              <button type="submit" title="Ara">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              </button>
            </form>

            {oneriler.length > 0 && (
              <div className={styles.suggestionsBox}>
                {oneriler.map((item) => {
                  const isUser = item.tur === 'kisi';
                  let title = '';
                  let suggestionImgSrc = null;
                  let initial = 'U';

                  if (isUser) {
                    const u = normalizeUserItem(item)
                    const info = computeUserTitle(u)
                    title = info.title
                    initial = (u.KullaniciAdi || info.localPart || (u.Isim || u.Soyisim) || 'U').charAt(0).toUpperCase()
                    suggestionImgSrc = u.ProfilResmiBase64 ? `data:image/png;base64,${extractBase64(u.ProfilResmiBase64)}` : null
                  } else {
                    title = item.title || item.volumeInfo?.title || 'Öğe';
                    if (item.tur === 'film') suggestionImgSrc = item.poster_path ? `https://image.tmdb.org/t/p/w92${item.poster_path}` : svgPlaceholder('Film',40,60);
                    else if (item.tur === 'kitap') suggestionImgSrc = item.volumeInfo?.imageLinks?.thumbnail ? item.volumeInfo.imageLinks.thumbnail : svgPlaceholder('Kitap',40,60);
                    else suggestionImgSrc = item.main_picture?.medium || svgPlaceholder('Anime',40,60);
                  }

                  return (
                    <div key={`${item.tur}-${item.id || item.Email}`} className={styles.suggestionItem} onClick={() => oneriSec(item)}>
                      {isUser ? (
                        suggestionImgSrc ? (
                          <img src={suggestionImgSrc} alt={title} className={styles.suggestionImg} />
                        ) : (
                          <div className={styles.suggestionPlaceholder}>{initial}</div>
                        )
                      ) : (
                        <img src={suggestionImgSrc} alt={title} className={styles.suggestionImg} />
                      )}
                      <div className={styles.suggestionInfo}>
                        <span className={styles.suggestionTitle}>{title}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles.filterButtons}>
            <button className={`${styles.filterBtn} ${aktifFiltre === "hepsi" ? styles.active : ""}`} onClick={() => filtreGuncelle("hepsi")}>Hepsi</button>
            <button className={`${styles.filterBtn} ${aktifFiltre === "film" ? styles.active : ""}`} onClick={() => filtreGuncelle("film")}>Filmler</button>
            <button className={`${styles.filterBtn} ${aktifFiltre === "kitap" ? styles.active : ""}`} onClick={() => filtreGuncelle("kitap")}>Kitaplar</button>
            <button className={`${styles.filterBtn} ${aktifFiltre === "anime" ? styles.active : ""}`} onClick={() => filtreGuncelle("anime")}>Animeler</button>
            <button className={`${styles.filterBtn} ${aktifFiltre === "kisi" ? styles.active : ""}`} onClick={() => filtreGuncelle("kisi")}>Kişiler</button>
          </div>
        </div>

        <div className={styles.filmGrid}>
          {filmler.length > 0 ? (
            filmler.map((item) => {
              const isUser = item.tur === 'kisi';
              let title = '';
              let image = null;
              let initial = 'U';

              if (isUser) {
                const u = normalizeUserItem(item)
                const info = computeUserTitle(u)
                title = info.title
                initial = (u.KullaniciAdi || info.localPart || (u.Isim || u.Soyisim) || 'U').charAt(0).toUpperCase()
                image = u.ProfilResmiBase64 ? `data:image/png;base64,${extractBase64(u.ProfilResmiBase64)}` : null
              } else if (item.tur === 'film') {
                title = item.title || 'Film'
                image = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : svgPlaceholder('Film',200,200)
              } else if (item.tur === 'kitap') {
                title = item.volumeInfo?.title || 'Kitap'
                image = item.volumeInfo?.imageLinks?.thumbnail ? item.volumeInfo.imageLinks.thumbnail : svgPlaceholder('Kitap',200,200)
              } else {
                title = item.title || 'Anime'
                image = item.main_picture?.large || svgPlaceholder('Anime',200,200)
              }

              const handleClick = () => {
                // navigasyondan önce home durumunu kaydet
                saveHomeState();
                if (isUser) {
                  const targetEmail = (item.Email || item.email || item.Email) || null
                  if (!targetEmail) { alert('Bu kullanıcının e-posta bilgisi yok.'); return }
                  navigate(`/user/${encodeURIComponent(targetEmail)}`);
                }
                else if (item.tur === 'film') navigate(`/movie/${item.id}`);
                else if (item.tur === 'kitap') navigate(`/book/${item.id}`);
                else if (item.tur === 'anime') navigate(`/anime/${item.id}`);
              };

              return (
                <div key={`${item.tur}-${item.id || item.Email}`} className={`${styles.filmCard} ${item.tur === 'kitap' ? styles.bookCard : ''} ${item.tur === 'anime' ? styles.animeCard : ''}`} onClick={handleClick} style={{cursor: 'pointer'}}>
                  {isUser ? (
                    image ? (
                      <img src={image} alt={title} style={{width:'100%', height: 200, objectFit:'cover'}} />
                    ) : (
                      <div className={styles.userPlaceholderFill}>
                        <div className={profileStyles.avatarPlaceholder} style={{width:'80%', height:'80%', fontSize:48, borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center'}}>{initial}</div>
                      </div>
                    )
                  ) : (
                    <img src={image} alt={title} />
                  )}
                  <div className={styles.filmInfo}>
                    <h3 style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{title}</h3>
                    <span className={styles.puan}>{isUser ? (item.Isim || item.Soyisim ? `${item.Isim || ''} ${item.Soyisim || ''}`.trim() : 'Kullanıcı') : (item.vote_average ? (Number(item.vote_average).toFixed(1)) : '-')}</span>
                  </div>
                </div>
              );
            })
          ) : (
            // Eğer arama yapıldı ama sonuç yoksa mesaj göster
            searchPerformed ? (
              <div style={{marginTop:"100px", textAlign:"center", color:"#ccc"}}>
                {aramaMetni ? `Aradığınız "${aramaMetni}" bulunamadı.` : 'Aradığınız şey bulunamadı.'}
              </div>
            ) : (
              <div style={{marginTop:"100px", textAlign:"center", color:"#666"}} />
            )
          )}
        </div>
      </main>
    </div>
  );
}

export default Home;