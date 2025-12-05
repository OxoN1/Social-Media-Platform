import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import styles from './Profile.module.css'

function UserProfile() {
  const { email } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isFollowing, setIsFollowing] = useState(false)
  const [followLoading, setFollowLoading] = useState(false)

  // Yeni: aktiviteler ve etkileşim state'leri
  const [activities, setActivities] = useState([])
  const [activityReactions, setActivityReactions] = useState({})
  const [activityComments, setActivityComments] = useState({})

  const extractBase64 = (val) => {
    if (!val) return null
    if (typeof val !== 'string') return null
    const trimmed = val.trim()
    // Eğer zaten tam data-url ise direkt döndür
    if (trimmed.startsWith('data:')) {
      return trimmed
    }
    // Eğer sadece base64 içeriği geldiyse data url oluştur
    const maybe = trimmed.replace(/\s+/g, '')
    const isB64 = /^[A-Za-z0-9+/=]+$/.test(maybe) && maybe.length > 50
    return isB64 ? `data:image/png;base64,${maybe}` : null
  }

  // Tarih gösterimi: sadece YYYY-MM-DD veya locale date (saat kaldırılır)
  const formatDate = (raw) => {
    if (!raw) return null
    try {
      // Eğer "2023-01-01T00:00:00" gibi geliyorsa T öncesini al
      if (typeof raw === 'string') {
        const tIndex = raw.indexOf('T')
        if (tIndex > 0) return raw.substring(0, tIndex)
        const spaceIndex = raw.indexOf(' ')
        if (spaceIndex > 0) return raw.substring(0, spaceIndex)
        // fallback: Date objesi ile lokal format
        const d = new Date(raw)
        if (!isNaN(d)) return d.toLocaleDateString('tr-TR')
        return raw
      }
      if (raw instanceof Date && !isNaN(raw)) return raw.toLocaleDateString('tr-TR')
      return String(raw)
    } catch {
      return String(raw)
    }
  }

  useEffect(() => {
    if (!email) {
      setError('E-posta bilgisi yok.')
      setLoading(false)
      return
    }

    const fetchProfile = async () => {
      setLoading(true)
      try {
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`)
        if (!res.ok) {
          const txt = await res.text().catch(()=>null)
          throw new Error(txt || 'Profil alınamadı')
        }
        const data = await res.json()
        const raw = data.kullanici || data || {}

        const normalized = {
          Id: raw.Id || raw.id || null,
          Isim: raw.Isim || raw.isim || '',
          Soyisim: raw.Soyisim || raw.soyisim || '',
          KullaniciAdi: raw.KullaniciAdi || raw.kullaniciAdi || raw.username || '',
          Email: raw.Email || raw.email || email,
          DogumTarihi: raw.DogumTarihi || raw.dogumTarihi || null,
          ProfilResmiBase64: raw.ProfilResmiBase64 || raw.profilResmiBase64 || raw.profilResmi || null,
          Biyografi: raw.Biyografi ?? raw.biyografi ?? null,
          FollowerCount: Number(raw.FollowerCount ?? raw.followerCount ?? raw.TakipciSayisi ?? null) || 0,
          FollowingCount: Number(raw.FollowingCount ?? raw.followingCount ?? raw.TakipEdilenSayisi ?? null) || 0
        }

        setUser(normalized)
      } catch (err) {
        console.error(err)
        setError(err.message || 'Hata')
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [email])

  // takip durumunu kontrol et
  useEffect(() => {
    const checkFollowing = async () => {
      const currentEmail = localStorage.getItem('userEmail')
      if (!currentEmail || !email || currentEmail === email) return
      try {
        const res = await fetch(`http://localhost:5000/api/auth/is-following?followerEmail=${encodeURIComponent(currentEmail)}&followingEmail=${encodeURIComponent(email)}`)
        if (!res.ok) return
        const j = await res.json()
        setIsFollowing(Boolean(j.isFollowing))
      } catch (err) {
        console.error('is-following error', err)
      }
    }
    checkFollowing()
  }, [email])

  // --- Aktivite çekme: profil kullanıcısının son 7 aktivitesi ---
  useEffect(() => {
    if (!user || !user.Id) return

    const fetchUserActivities = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/activities/user-activities/${user.Id}`)
        if (!res.ok) return
        const data = await res.json()
        const raw = data.activities || []
        // medyaya dair başlık, kapak ve yol bilgisiyle zenginlet
        const enriched = await Promise.all(raw.map(async (a) => {
          const type = (a.contentType || a.mediaType || '').toLowerCase()
          const id = a.contentId || a.mediaId
          if (!type || !id) return a
          try {
            if (type === 'movie' || type === 'film') {
              const r = await fetch(`http://localhost:5000/api/movies/detay/${id}`)
              const dj = r.ok ? await r.json() : null
              const m = dj?.movie || dj
              return {
                ...a,
                mediaTitle: m?.title || m?.name || 'Film',
                mediaDescription: m?.overview || '',
                mediaCover: m?.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : null,
                mediaPath: `/movie/${id}`
              }
            }
            if (type === 'book' || type === 'kitap') {
              const r = await fetch(`http://localhost:5000/api/books/detail/${id}`)
              const dj = r.ok ? await r.json() : null
              const b = dj?.book || dj
              const imgThumb = b?.volumeInfo?.imageLinks?.thumbnail
              return {
                ...a,
                mediaTitle: b?.volumeInfo?.title || b?.title || 'Kitap',
                mediaDescription: b?.volumeInfo?.description || '',
                mediaCover: imgThumb || null,
                mediaPath: `/book/${id}`
              }
            }
            if (type === 'anime') {
              const r = await fetch(`http://localhost:5000/api/anime/detail/${id}`)
              const dj = r.ok ? await r.json() : null
              const aNode = dj?.anime || dj?.data || dj
              const picture = aNode?.main_picture?.medium || aNode?.main_picture?.large
              return {
                ...a,
                mediaTitle: aNode?.title || 'Anime',
                mediaDescription: aNode?.synopsis || aNode?.description || '',
                mediaCover: picture || null,
                mediaPath: `/anime/${id}`
              }
            }
          } catch (e) {
            console.warn('Enrich failed for', type, id, e)
          }
          return a
        }))

        setActivities(enriched)
        // yüklenen aktiviteler için etkileşimleri getir (isteğe bağlı; burada sadece yükleyip gösteriyoruz)
        await loadActivityInteractions(enriched)
      } catch (err) {
        console.error('Aktiviteler yüklenemedi:', err)
      }
    }

    fetchUserActivities()
  }, [user])

  const safeJson = async (res) => {
    if (!res || !res.ok) return {}
    try { return await res.json() } catch { return {} }
  }

  const getTimeAgo = (dateString) => {
    if (!dateString) return ''
    const now = new Date()
    const past = new Date(dateString)
    const diffMs = now - past
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'Az önce'
    if (diffMins < 60) return `${diffMins} dakika önce`
    if (diffHours < 24) return `${diffHours} saat önce`
    if (diffDays < 7) return `${diffDays} gün önce`
    return past.toLocaleDateString('tr-TR')
  }

  // interactions yükle (isteğe bağlı; Home'daki gibi kullanılır)
  const loadActivityInteractions = async (activitiesList) => {
    const reactionsData = {}
    const commentsData = {}

    for (const activity of activitiesList) {
      const activityKey = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}`

      try {
        const reactionsRes = await fetch(
          `http://localhost:5000/api/activities/reactions/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        )
        if (reactionsRes.ok) {
          const d = await reactionsRes.json()
          reactionsData[activityKey] = d
        }

        const commentsRes = await fetch(
          `http://localhost:5000/api/activities/comments/${activity.activityType}/${activity.userId}/${activity.contentId || activity.mediaId}`
        )
        if (commentsRes.ok) {
          const d = await commentsRes.json()
          commentsData[activityKey] = d.comments || []
        }
      } catch (err) {
        console.error('Aktivite etkileşimleri yüklenemedi:', err)
      }
    }

    setActivityReactions(reactionsData)
    setActivityComments(commentsData)
  }

  // Home'dakine benzer reaction/comment fonksiyonları backend ile uyumlu kalır,
  // fakat burada UserProfile için butonlar artık görünmeyecek, fonksiyonlar korundu.
  const handleActivityReaction = async (activity, reactionType) => {
    const emailLocal = localStorage.getItem('userEmail')
    if (!emailLocal) { alert('Lütfen giriş yapın'); return }

    const payload = {
      Email: emailLocal,
      ActivityType: activity.activityType,
      ActivityUserId: activity.userId,
      ActivityContentId: String(activity.contentId || activity.mediaId),
      ReactionType: reactionType
    }

    try {
      const res = await fetch('http://localhost:5000/api/activities/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const txt = await res.text().catch(()=>null)
        const j = txt ? JSON.parse(txt) : null
        throw new Error(j?.mesaj || txt || `HTTP ${res.status}`)
      }

      // güncelleme: bu sayfada görünmüyor olsa da etkileşim verisini güncelle
      await loadActivityInteractions([activity])
    } catch (err) {
      console.error('Tepki verilemedi:', err)
      alert('Tepki eklenemedi: ' + (err.message || err))
    }
  }

  const handleActivityComment = async (activity, commentText) => {
    const emailLocal = localStorage.getItem('userEmail')
    if (!emailLocal) { alert('Lütfen giriş yapın'); return }
    if (!commentText || !commentText.trim()) { alert('Lütfen bir yorum yazın'); return }

    const payload = {
      Email: emailLocal,
      ActivityType: activity.activityType,
      ActivityUserId: activity.userId,
      ActivityContentId: String(activity.contentId || activity.mediaId),
      Comment: commentText
    }

    try {
      const res = await fetch('http://localhost:5000/api/activities/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const txt = await res.text().catch(()=>null)
        const j = txt ? JSON.parse(txt) : null
        throw new Error(j?.mesaj || txt || `HTTP ${res.status}`)
      }

      await loadActivityInteractions([activity])
    } catch (err) {
      console.error('Yorum yapılamadı:', err)
      alert('Yorum eklenemedi: ' + (err.message || err))
    }
  }

  const cikisYap = () => {
    localStorage.removeItem('token'); localStorage.removeItem('userEmail');
    navigate('/');
  };

  const gotoList = (type) => {
    navigate(`/user/${encodeURIComponent(email)}/${type}`)
  }

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (error) return <div className={styles.center}>Hata: {error}</div>
  if (!user) return <div className={styles.center}>Kullanıcı bulunamadı.</div>

  const currentEmail = typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null
  const showFollow = currentEmail && currentEmail !== email

  // Profil resmi için normalize edilmiş data-url
  const profileImg = extractBase64(user.ProfilResmiBase64)

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>

        {showFollow && (
          <button
            onClick={async () => {
              const currentEmail = localStorage.getItem('userEmail')
              if (!currentEmail) { alert('Lütfen giriş yapın.'); navigate('/'); return }
              setFollowLoading(true)
              try {
                const endpoint = isFollowing ? 'unfollow' : 'follow'
                const res = await fetch(`http://localhost:5000/api/auth/${endpoint}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ followerEmail: currentEmail, followingEmail: email })
                })
                const data = await res.json().catch(()=>null)
                if (!res.ok) {
                  alert(data?.mesaj || 'İşlem başarısız')
                  return
                }
                setIsFollowing(!isFollowing)
                const refreshed = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`)
                if (refreshed.ok) {
                  const d = await refreshed.json().catch(()=>null)
                  const r = d?.kullanici || d || {}
                  setUser(u => ({ ...u,
                    FollowerCount: Number(r.FollowerCount ?? r.followerCount ?? 0) || 0,
                    FollowingCount: Number(r.FollowingCount ?? r.followingCount ?? 0) || 0
                  }))
                }
              } catch (err) {
                console.error(err)
                alert('Sunucu hatası')
              } finally {
                setFollowLoading(false)
              }
            }}
            disabled={followLoading}
            aria-pressed={isFollowing}
            title={isFollowing ? 'Takiptesiniz — Tıklayarak bırakabilirsiniz' : 'Takip Et'}
            className={`${styles.cardFollowBtn} ${isFollowing ? styles.following : ''}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill={isFollowing ? '#ff3b30' : 'none'} stroke={isFollowing ? '#ff3b30' : '#fff'} strokeWidth="1.5" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 21s-7-4.35-9-7.1C-1.2 9.9 4 4 8 6c1.8.9 2.9 3 4 3s2.2-2.1 4-3c4-2 9.2 3.9 5 7.9C19 16.65 12 21 12 21z" />
            </svg>
          </button>
        )}

        <div className={styles.header}>
          <div className={styles.avatarWrap}>
            {profileImg
              ? <img className={styles.avatar} src={profileImg} alt="Profil" />
              : <div className={styles.avatarPlaceholder}>{(user.KullaniciAdi || user.Email || 'U').charAt(0).toUpperCase()}</div>
            }
          </div>

          <div className={styles.mainInfo}>
            <h2 className={styles.name}>{(user.Isim || '') + (user.Soyisim ? ' ' + user.Soyisim : '')}</h2>
            <div style={{display:'flex', gap:8, alignItems:'center', marginTop:8}}>
              <div className={styles.handle}>@{user.KullaniciAdi || '-'}</div>
            </div>

            <div style={{display:'flex', gap:12, marginTop:8, color:'#ddd', fontSize:13}}>
              <button onClick={() => gotoList('followers')} style={{background:'transparent', border:'none', color:'#ddd', cursor:'pointer', padding:0}}>
                <strong style={{color:'#fff'}}>{user.FollowerCount ?? 0}</strong> Takipçi
              </button>
              <button onClick={() => gotoList('following')} style={{background:'transparent', border:'none', color:'#ddd', cursor:'pointer', padding:0}}>
                <strong style={{color:'#fff'}}>{user.FollowingCount ?? 0}</strong> Takip
              </button>
            </div>
          </div>
        </div>

        <div className={styles.details} style={{marginTop:12}}>
          <div className={styles.row}>
            <div className={styles.label}>E-posta</div>
            <div className={styles.value}>{user.Email || '-'}</div>
          </div>
          <div className={styles.row}>
            <div className={styles.label}>Doğum</div>
            <div className={styles.value}>{user.DogumTarihi ? formatDate(user.DogumTarihi) : '-'}</div>
          </div>
        </div>

        <div className={styles.libraryCard} style={{marginTop:12}}>
          <div className={styles.libraryHeader}>
            <strong>Biyografi</strong>
          </div>
          <div className={styles.bioDisplay}>
            {user.Biyografi ? user.Biyografi : <span style={{color:'#999'}}>Henüz biyografi yok.</span>}
          </div>
        </div>

        {/* Son aktiviteler: buton/yorum bölümleri kaldırıldı (sadece içerik gösterimi) */}
        <div style={{marginTop:16}}>
          <h3 style={{margin:'8px 0 12px 0'}}>Son Aktiviteler</h3>
          {activities.length === 0 ? (
            <div style={{color:'#bbb'}}>Henüz aktivite yok.</div>
          ) : (
            <div style={{display:'flex', flexDirection:'column', gap:12}}>
              {activities.map((activity, idx) => {
                const key = `${activity.activityType}_${activity.userId}_${activity.contentId || activity.mediaId}_${idx}`
                const timeAgo = getTimeAgo(activity.createdAt)

                const actorRaw = activity.userProfilResmiBase64 || activity.userProfileImage || activity.userAvatar || activity.userProfile || activity.userProfilResmi || activity.userPicture
                const actorImg = extractBase64(actorRaw)
                const actorInitial = (activity.userName || activity.userFullName || 'U').charAt(0).toUpperCase()

                return (
                  <div key={key} style={{background:'rgba(255,255,255,0.03)', padding:12, borderRadius:10, border:'1px solid rgba(255,255,255,0.04)'}}>
                    <div style={{display:'flex', gap:12, alignItems:'center'}}>
                      <div style={{width:44, height:44, borderRadius:22, overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', background:'linear-gradient(135deg,#774dda,#00d9ff)'}}>
                        {actorImg ? <img src={actorImg} alt={activity.userName || 'Kullanıcı'} style={{width:'100%', height:'100%', objectFit:'cover'}} /> : <div style={{color:'#fff', fontWeight:700}}>{actorInitial}</div>}
                      </div>
                      <div style={{flex:1}}>
                        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:8}}>
                          <div>
                            <div style={{fontWeight:700, color:'#fff'}}>{activity.userFullName || activity.userName || 'Kullanıcı'}</div>
                            <div style={{fontSize:12, color:'rgba(255,255,255,0.6)'}}>{timeAgo}</div>
                          </div>
                        </div>
                        <div style={{marginTop:8}}>
                          {activity.activityType === 'reaction' && (
                            <div style={{display:'flex', gap:8, alignItems:'center', flexWrap:'wrap'}}>
                              <div style={{color:'rgba(255,255,255,0.9)'}}><strong>{activity.mediaTitle || (activity.contentType === 'movie' ? 'Film' : activity.contentType === 'book' ? 'Kitap' : 'İçerik')}</strong> için tepki verdi</div>
                              <div style={{background:'rgba(255,255,255,0.06)', padding:'4px 8px', borderRadius:12}}>{activity.reactionType}</div>
                            </div>
                          )}
                          {activity.activityType === 'comment' && (
                            <div>
                              <div style={{color:'rgba(255,255,255,0.9)'}}><strong>{activity.mediaTitle || 'İçerik'}</strong> için yorum yaptı</div>
                              <div style={{marginTop:6, color:'rgba(255,255,255,0.85)'}}>"{activity.comment}"</div>
                            </div>
                          )}
                          {activity.activityType === 'rating' && (
                            <div style={{display:'flex', gap:8, alignItems:'center'}}>
                              <div style={{color:'rgba(255,255,255,0.9)'}}><strong>{activity.mediaTitle || 'İçerik'}</strong> için puan verdi</div>
                              <div style={{background:'rgba(255,255,255,0.06)', padding:'4px 8px', borderRadius:12}}>⭐ {activity.rating}/10</div>
                            </div>
                          )}

                          {activity.mediaTitle && (
                            <div style={{display:'flex', gap:12, marginTop:10, alignItems:'flex-start'}}>
                              {activity.mediaCover ? (
                                <img src={activity.mediaCover} alt={activity.mediaTitle} style={{width:84, height:120, objectFit:'cover', borderRadius:8}} />
                              ) : (
                                <div style={{width:84, height:120, borderRadius:8, background:'rgba(255,255,255,0.03)'}} />
                              )}
                              <div style={{flex:1}}>
                                <div style={{fontWeight:700, color:'#fff'}}>{activity.mediaTitle}</div>
                                {activity.mediaDescription && <div style={{color:'rgba(255,255,255,0.7)', marginTop:6, fontSize:13, lineHeight:1.3}}>{activity.mediaDescription.substring(0,180)}{activity.mediaDescription.length>180?'...':''}</div>}
                                {activity.mediaPath && <button onClick={() => navigate(activity.mediaPath)} style={{marginTop:10, padding:'8px 12px', borderRadius:16, border:'none', background:'linear-gradient(135deg,#00d9ff,#774dda)', color:'#fff', cursor:'pointer'}}>Detaya Git</button>}
                              </div>
                            </div>
                          )}
                        </div>
                        {/* NOT: Tepki ve yorum butonları gösterilmiyor (isteğiniz üzere) */}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

export default UserProfile