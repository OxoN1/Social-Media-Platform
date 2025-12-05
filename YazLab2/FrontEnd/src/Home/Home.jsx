/* Dosyada sadece kullan�c� kart� ve �neri alan�ndaki kullan�c� ba�l�klar� ve avatar mant��� g��lendirildi.
   A�a��da ilgili fonksiyonlar g�ncellenmi� �ekilde korunmu�tur. Di�er kodlar aynen kalm��t�r. */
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
  const [userId, setUserId] = useState(null);
  const [activities, setActivities] = useState([]);
  const [activityReactions, setActivityReactions] = useState({});
  const [activityComments, setActivityComments] = useState({});
  const [showComments, setShowComments] = useState({});
  const [newComment, setNewComment] = useState({});
  const [showPopular, setShowPopular] = useState(false);
  const [popularContent, setPopularContent] = useState([]);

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

  // Aktivite ��elerini zenginle�tir: kapak g�rseli, ba�l�k, a��klama ve t�klanabilir yol
  const enrichActivities = async (items) => {
    try {
      const tasks = items.map(async (a) => {
        const type = (a.contentType || a.mediaType || '').toLowerCase();
        const id = a.contentId || a.mediaId;
        if (!type || !id) return a;

        try {
          if (type === 'movie' || type === 'film') {
            const res = await fetch(`http://localhost:5000/api/movies/detay/${id}`);
            const dj = res.ok ? await res.json() : null;
            const m = dj?.movie || dj;
            return {
              ...a,
              mediaTitle: m?.title || m?.name || 'Film',
              mediaDescription: m?.overview || '',
              mediaCover: m?.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : svgPlaceholder('Film', 200, 120),
              mediaPath: `/movie/${id}`
            };
          }
          if (type === 'book' || type === 'kitap') {
            const res = await fetch(`http://localhost:5000/api/books/detail/${id}`);
            const dj = res.ok ? await res.json() : null;
            const b = dj?.book || dj;
            const imgThumb = b?.volumeInfo?.imageLinks?.thumbnail;
            return {
              ...a,
              mediaTitle: b?.volumeInfo?.title || b?.title || 'Kitap',
              mediaDescription: b?.volumeInfo?.description || '',
              mediaCover: imgThumb || svgPlaceholder('Kitap', 200, 120),
              mediaPath: `/book/${id}`
            };
          }
          if (type === 'anime') {
            const res = await fetch(`http://localhost:5000/api/anime/detail/${id}`);
            const dj = res.ok ? await res.json() : null;
            const aNode = dj?.anime || dj?.data || dj;
            const picture = aNode?.main_picture?.medium || aNode?.main_picture?.large;
            return {
              ...a,
              mediaTitle: aNode?.title || 'Anime',
              mediaDescription: aNode?.synopsis || aNode?.description || '',
              mediaCover: picture || svgPlaceholder('Anime', 200, 120),
              mediaPath: `/anime/${id}`
            };
          }
        } catch (e) {
          console.warn('Enrich failed for', type, id, e);
        }
        return a;
      });
      const enriched = await Promise.all(tasks);
      setActivities(enriched);
    } catch (e) {
      console.warn('enrichActivities error', e);
      setActivities(items);
    }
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
      // Scroll pozisyonunu render sonras� uygala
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

  // --- PROF�L �EKME ---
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
        setUserId(raw.Id || raw.id || null);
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

  // --- AKT�V�TE �EKME ---
  useEffect(() => {
    if (!userId) return;
    const fetchActivities = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/activities/recent-activities/${userId}`);
        if (!res.ok) return;
        const data = await res.json();
        const raw = data.activities || [];
        // aktiviteleri medya bilgileri ile zenginle�tir
        await enrichActivities(raw);
        // Her aktivite i�in tepki ve yorumlar� y�kle
        await loadActivityInteractions(raw);
      } catch (err) {
        console.error('Aktiviteler y�klenemedi:', err);
      }
    };
    fetchActivities();
  }, [userId]);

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
      // yeni sonu�lar� kaydet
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
    // Ge�erli durumu kaydet, sonra y�nlendir
    saveHomeState();
    navigate(path);
  };

  const cikisYap = () => {
    localStorage.removeItem('token'); localStorage.removeItem('userEmail');
    navigate('/');
  };

  const anaSayfayiTemizle = () => {
    setFilmler([]);
    setAramaMetni("");
    setSearchPerformed(false);
    setOneriler([]);
    setAktifFiltre("hepsi");
    setShowPopular(false);
    sessionStorage.removeItem(STORAGE_KEY);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const populerleriGetir = async () => {
    if (showPopular) {
      setShowPopular(false);
      setFilmler([]);
      setSearchPerformed(false);
      return;
    }

    setShowPopular(true);
    setSearchPerformed(true);
    
    try {
      const [moviesRes, booksRes, animeRes] = await Promise.all([
        fetch('http://localhost:5000/api/movies/populer'),
        fetch('http://localhost:5000/api/books/populer'),
        fetch('http://localhost:5000/api/anime/populer')
      ]);

      const moviesData = await safeJson(moviesRes);
      const booksData = await safeJson(booksRes);
      const animeData = await safeJson(animeRes);

      const movies = (moviesData.results || []).slice(0, 10).map(m => ({ ...m, tur: 'film' }));
      const books = (booksData.items || []).slice(0, 10).map(b => ({ ...b, tur: 'kitap' }));
      const anime = (animeData.data || []).slice(0, 10).map(a => ({ ...a.node, tur: 'anime' }));

      const combined = [...movies, ...books, ...anime].sort(() => Math.random() - 0.5);
      setFilmler(combined);
    } catch (err) {
      console.error('Popüler içerikler yüklenemedi:', err);
      alert('Popüler içerikler yüklenemedi');
    }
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

  const getTimeAgo = (dateString) => {
    const now = new Date();
    const past = new Date(dateString);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Az önce';
    if (diffMins < 60) return `${diffMins} dakika önce`;
    if (diffHours < 24) return `${diffHours} saat önce`;
    if (diffDays < 7) return `${diffDays} gün önce`;
    return past.toLocaleDateString('tr-TR');
  }

  // Aktivite etkile�imlerini y�kle
  const loadActivityInteractions = async (activitiesList) => {
    const reactionsData = {};
    const commentsData = {};
    
    for (const activity of activitiesList) {
      const activityKey = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}`;
      
      try {
        // Tepkileri y�kle
        const reactionsRes = await fetch(
          `http://localhost:5000/api/activities/reactions/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        );
        if (reactionsRes.ok) {
          const data = await reactionsRes.json();
          reactionsData[activityKey] = data;
        }

        // Yorumlar� y�kle
        const commentsRes = await fetch(
          `http://localhost:5000/api/activities/comments/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        );
        if (commentsRes.ok) {
          const data = await commentsRes.json();
          commentsData[activityKey] = data.comments || [];
        }

        // Kullan�c�n�n kendi tepkisini kontrol et
        if (email) {
          const userReactionRes = await fetch(
            `http://localhost:5000/api/activities/user-reaction/${encodeURIComponent(email)}/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
          );
          if (userReactionRes.ok) {
            const userReaction = await userReactionRes.json();
            if (reactionsData[activityKey]) {
              reactionsData[activityKey].userReaction = userReaction;
            }
          }
        }
      } catch (err) {
        console.error('Aktivite etkile�imleri y�klenemedi:', err);
      }
    }

    setActivityReactions(reactionsData);
    setActivityComments(commentsData);
  };

  // Aktiviteye tepki ver
  const handleActivityReaction = async (activity, reactionType) => {
    if (!email) { alert('L�tfen giri� yap�n'); return; }
    
    const activityKey = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}`;
    
    try {
      const res = await fetch('http://localhost:5000/api/activities/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          ActivityType: activity.activityType,
          ActivityUserId: activity.userId,
          ActivityContentId: activity.contentId || activity.mediaId,
          ReactionType: reactionType
        })
      });

      if (res.ok) {
        // Tepkileri yeniden y�kle
        const reactionsRes = await fetch(
          `http://localhost:5000/api/activities/reactions/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        );
        if (reactionsRes.ok) {
          const data = await reactionsRes.json();
          
          // Kullan�c�n�n tepkisini de kontrol et
          const userReactionRes = await fetch(
            `http://localhost:5000/api/activities/user-reaction/${encodeURIComponent(email)}/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
          );
          if (userReactionRes.ok) {
            const userReaction = await userReactionRes.json();
            data.userReaction = userReaction;
          }

          setActivityReactions(prev => ({ ...prev, [activityKey]: data }));
        }
      }
    } catch (err) {
      console.error('Tepki verilemedi:', err);
      alert('Tepki eklenemedi');
    }
  };

  // Aktiviteye yorum yap
  const handleActivityComment = async (activity) => {
    if (!email) { alert('L�tfen giri� yap�n'); return; }
    
    const activityKey = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}`;
    const commentText = newComment[activityKey];
    
    if (!commentText || !commentText.trim()) {
      alert('Lütfen bir yorum yazın');
      return;
    }

    try {
      const res = await fetch('http://localhost:5000/api/activities/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          ActivityType: activity.activityType,
          ActivityUserId: activity.userId,
          ActivityContentId: activity.contentId || activity.mediaId,
          Comment: commentText
        })
      });

      if (res.ok) {
        // Yorumlar� yeniden y�kle
        const commentsRes = await fetch(
          `http://localhost:5000/api/activities/comments/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        );
        if (commentsRes.ok) {
          const data = await commentsRes.json();
          setActivityComments(prev => ({ ...prev, [activityKey]: data.comments || [] }));
          setNewComment(prev => ({ ...prev, [activityKey]: '' }));
        }
      }
    } catch (err) {
      console.error('Yorum yap�lamad�:', err);
      alert('Yorum eklenemedi');
    }
  };

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.floatingProfile}>
        <button className={styles.homeBtn} onClick={anaSayfayiTemizle} title="Ana Sayfayı Temizle">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
        </button>
        <button 
          className={`${styles.popularBtn} ${showPopular ? styles.active : ''}`} 
          onClick={populerleriGetir} 
          title="Popüler İçerikler"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path>
          </svg>
        </button>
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

        {/* AKT�V�TE AKI�I */}
        {!searchPerformed && activities.length > 0 && (
          <div className={styles.activityFeed}>
            <h2 className={styles.feedTitle}>Takip Ettiklerinizin Aktiviteleri</h2>
            <div className={styles.activityList}>
              {activities.map((activity, index) => {
                const timeAgo = getTimeAgo(activity.createdAt);
                
                return (
                  <div key={index} className={styles.activityCard}>
                    <div className={styles.activityHeader}>
                      <div 
                        className={styles.activityUser} 
                        onClick={() => activity.userEmail && navigate(`/user/${encodeURIComponent(activity.userEmail)}`)}
                        style={{cursor: activity.userEmail ? 'pointer' : 'default'}}
                      >
                        <div className={styles.activityAvatar}>
                          {activity.userName ? activity.userName.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div className={styles.activityUserInfo}>
                          <span className={styles.activityUserName}>
                            {activity.userFullName || activity.userName || 'Kullanıcı'}
                          </span>
                          <span className={styles.activityTime}>{timeAgo}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className={styles.activityContent}>
                      {activity.activityType === 'reaction' && (
                        <div style={{display:'flex', flexDirection:'column', gap:16}}>
                          <div style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap'}}>
                            <span style={{color:'rgba(255,255,255,0.9)', fontSize:'0.95rem'}}>
                              <strong>{activity.mediaTitle || (activity.contentType === 'movie' ? 'Film' : activity.contentType === 'book' ? 'Kitap' : 'Anime')}</strong> için tepki verdi
                            </span>
                            <span className={styles.reactionBadge}>{activity.reactionType}</span>
                          </div>
                          {activity.mediaTitle && (
                            <div style={{display:'flex', gap:16, backgroundColor:'rgba(0,0,0,0.3)', padding:16, borderRadius:12, border:'1px solid rgba(255,255,255,0.05)'}}>
                              <img 
                                src={activity.mediaCover} 
                                alt={activity.mediaTitle} 
                                style={{width:100, height:150, objectFit:'cover', borderRadius:10, boxShadow:'0 4px 12px rgba(0,0,0,0.5)', flexShrink:0}} 
                              />
                              <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:8}}>
                                <div style={{color:'#fff', fontWeight:700, fontSize:'1.1rem', lineHeight:1.3}}>{activity.mediaTitle}</div>
                                {activity.mediaDescription && (
                                  <div style={{color:'rgba(255,255,255,0.7)', fontSize:'0.9rem', lineHeight:1.5}}>
                                    {activity.mediaDescription.substring(0,200)}{activity.mediaDescription.length>200?'...':''}
                                  </div>
                                )}
                                {activity.mediaPath && (
                                  <button 
                                    onClick={()=>navigate(activity.mediaPath)} 
                                    className={styles.filterBtn}
                                    style={{
                                      marginTop:'auto',
                                      alignSelf:'flex-start',
                                      fontSize:'0.85rem',
                                      padding:'8px 16px',
                                      background:'linear-gradient(135deg, #00d9ff 0%, #774dda 100%)',
                                      border:'none',
                                      color:'white'
                                    }}
                                  >
                                    Detaya Git 
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {activity.activityType === 'comment' && (
                        <div style={{display:'flex', flexDirection:'column', gap:12}}>
                          <p className={styles.activityAction} style={{margin:0}}>
                            <strong>{activity.mediaTitle || (activity.mediaType === 'movie' ? 'Film' : activity.mediaType === 'book' ? 'Kitap' : 'Anime')}</strong> için yorum yaptı
                          </p>
                          <p className={styles.commentText}>"{activity.comment}"</p>
                          {activity.mediaTitle && (
                            <div style={{display:'flex', gap:16, backgroundColor:'rgba(0,0,0,0.3)', padding:16, borderRadius:12, border:'1px solid rgba(255,255,255,0.05)', marginTop:8}}>
                              <img 
                                src={activity.mediaCover} 
                                alt={activity.mediaTitle} 
                                style={{width:100, height:150, objectFit:'cover', borderRadius:10, boxShadow:'0 4px 12px rgba(0,0,0,0.5)', flexShrink:0}} 
                              />
                              <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:8}}>
                                <div style={{color:'#fff', fontWeight:700, fontSize:'1.1rem', lineHeight:1.3}}>{activity.mediaTitle}</div>
                                {activity.mediaDescription && (
                                  <div style={{color:'rgba(255,255,255,0.7)', fontSize:'0.9rem', lineHeight:1.5}}>
                                    {activity.mediaDescription.substring(0,200)}{activity.mediaDescription.length>200?'...':''}
                                  </div>
                                )}
                                {activity.mediaPath && (
                                  <button 
                                    onClick={()=>navigate(activity.mediaPath)} 
                                    className={styles.filterBtn}
                                    style={{
                                      marginTop:'auto',
                                      alignSelf:'flex-start',
                                      fontSize:'0.85rem',
                                      padding:'8px 16px',
                                      background:'linear-gradient(135deg, #00d9ff 0%, #774dda 100%)',
                                      border:'none',
                                      color:'white'
                                    }}
                                  >
                                    Detaya Git �
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {activity.activityType === 'rating' && (
                        <div style={{display:'flex', flexDirection:'column', gap:16}}>
                          <div style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap'}}>
                            <span style={{color:'rgba(255,255,255,0.9)', fontSize:'0.95rem'}}>
                              <strong>{activity.mediaTitle || (activity.mediaType === 'movie' ? 'Film' : activity.mediaType === 'book' ? 'Kitap' : 'Anime')}</strong> için puan verdi
                            </span>
                            <span className={styles.ratingBadge}>⭐ {activity.rating}/10</span>
                          </div>
                          {activity.mediaTitle && (
                            <div style={{display:'flex', gap:16, backgroundColor:'rgba(0,0,0,0.3)', padding:16, borderRadius:12, border:'1px solid rgba(255,255,255,0.05)'}}>
                              <img 
                                src={activity.mediaCover} 
                                alt={activity.mediaTitle} 
                                style={{width:100, height:150, objectFit:'cover', borderRadius:10, boxShadow:'0 4px 12px rgba(0,0,0,0.5)', flexShrink:0}} 
                              />
                              <div style={{flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:8}}>
                                <div style={{color:'#fff', fontWeight:700, fontSize:'1.1rem', lineHeight:1.3}}>{activity.mediaTitle}</div>
                                {activity.mediaDescription && (
                                  <div style={{color:'rgba(255,255,255,0.7)', fontSize:'0.9rem', lineHeight:1.5}}>
                                    {activity.mediaDescription.substring(0,200)}{activity.mediaDescription.length>200?'...':''}
                                  </div>
                                )}
                                {activity.mediaPath && (
                                  <button 
                                    onClick={()=>navigate(activity.mediaPath)} 
                                    className={styles.filterBtn}
                                    style={{
                                      marginTop:'auto',
                                      alignSelf:'flex-start',
                                      fontSize:'0.85rem',
                                      padding:'8px 16px',
                                      background:'linear-gradient(135deg, #00d9ff 0%, #774dda 100%)',
                                      border:'none',
                                      color:'white'
                                    }}
                                  >
                                    Detaya Git �
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Tepki ve Yorum B�l�m� */}
                    <div style={{marginTop:16, paddingTop:16, borderTop:'1px solid rgba(255,255,255,0.1)'}}>
                      {(() => {
                        const activityKey = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}`;
                        const reactions = activityReactions[activityKey];
                        const comments = activityComments[activityKey] || [];
                        const userReaction = reactions?.userReaction;

                        return (
                          <>
                            {/* Tepki Butonları */}
                            <div style={{display:'flex', gap:12, alignItems:'center', flexWrap:'wrap', marginBottom:12}}>
                              {['like', 'love', 'funny', 'sad'].map(type => {
                                const count = reactions?.reactionCounts?.[type] || 0;
                                const isActive = userReaction?.hasReaction && userReaction?.reactionType === type;
                                const emoji = type === 'like' ? '👍' : type === 'love' ? '❤️' : type === 'funny' ? '😂' : '😢';
                                
                                return (
                                  <button
                                    key={type}
                                    onClick={() => handleActivityReaction(activity, type)}
                                    style={{
                                      display:'flex',
                                      alignItems:'center',
                                      gap:6,
                                      padding:'6px 12px',
                                      borderRadius:20,
                                      border: isActive ? '2px solid rgba(0,217,255,0.8)' : '1px solid rgba(255,255,255,0.2)',
                                      background: isActive ? 'rgba(0,217,255,0.2)' : 'rgba(255,255,255,0.05)',
                                      color:'white',
                                      cursor:'pointer',
                                      fontSize:'0.9rem',
                                      transition:'all 0.3s ease'
                                    }}
                                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0,217,255,0.15)'}
                                    onMouseOut={(e) => e.currentTarget.style.background = isActive ? 'rgba(0,217,255,0.2)' : 'rgba(255,255,255,0.05)'}
                                  >
                                    <span>{emoji}</span>
                                    {count > 0 && <span style={{fontSize:'0.85rem',fontWeight:600}}>{count}</span>}
                                  </button>
                                );
                              })}
                              
                              <button
                                onClick={() => setShowComments(prev => ({...prev, [activityKey]: !prev[activityKey]}))}
                                style={{
                                  display:'flex',
                                  alignItems:'center',
                                  gap:6,
                                  padding:'6px 12px',
                                  borderRadius:20,
                                  border:'1px solid rgba(255,255,255,0.2)',
                                  background:'rgba(255,255,255,0.05)',
                                  color:'white',
                                  cursor:'pointer',
                                  fontSize:'0.9rem',
                                  marginLeft:'auto'
                                }}
                              >
                                💬 {comments.length > 0 && <span>{comments.length}</span>}
                              </button>
                            </div>

                            {/* Yorum Bölümü */}
                            {showComments[activityKey] && (
                              <div style={{marginTop:12, padding:12, background:'rgba(0,0,0,0.2)', borderRadius:8}}>
                                {/* Yorum Girişi */}
                                <div style={{display:'flex', gap:8, marginBottom:12}}>
                                  <input
                                    type="text"
                                    placeholder="Bir yorum yazın..."
                                    value={newComment[activityKey] || ''}
                                    onChange={(e) => setNewComment(prev => ({...prev, [activityKey]: e.target.value}))}
                                    style={{
                                      flex:1,
                                      padding:'8px 12px',
                                      borderRadius:20,
                                      border:'1px solid rgba(255,255,255,0.2)',
                                      background:'rgba(255,255,255,0.1)',
                                      color:'white',
                                      fontSize:'0.9rem'
                                    }}
                                    onKeyPress={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleActivityComment(activity);
                                      }
                                    }}
                                  />
                                  <button
                                    onClick={() => handleActivityComment(activity)}
                                    style={{
                                      padding:'8px 16px',
                                      borderRadius:20,
                                      border:'none',
                                      background:'linear-gradient(135deg, #00d9ff 0%, #774dda 100%)',
                                      color:'white',
                                      cursor:'pointer',
                                      fontSize:'0.9rem',
                                      fontWeight:600
                                    }}
                                  >
                                    Gönder
                                  </button>
                                </div>

                                {/* Yorumlar Listesi */}
                                {comments.length > 0 && (
                                  <div style={{display:'flex', flexDirection:'column', gap:8}}>
                                    {comments.map((c, idx) => (
                                      <div key={idx} style={{padding:8, background:'rgba(255,255,255,0.05)', borderRadius:8}}>
                                        <div style={{display:'flex', alignItems:'center', gap:8, marginBottom:4}}>
                                          <span style={{fontWeight:700, color:'#00d9ff', fontSize:'0.85rem'}}>
                                            {c.userFullName || c.userName}
                                          </span>
                                          <span style={{color:'rgba(255,255,255,0.5)', fontSize:'0.75rem'}}>
                                            {getTimeAgo(c.createdAt)}
                                          </span>
                                        </div>
                                        <div style={{color:'rgba(255,255,255,0.9)', fontSize:'0.9rem'}}>
                                          {c.comment}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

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
                // navigasyondan �nce home durumunu kaydet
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
            // E�er arama yap�ld� ama sonu� yoksa mesaj g�ster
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
