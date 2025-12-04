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

  const extractBase64 = (val) => {
    if (!val) return null
    if (typeof val !== 'string') return null
    if (val.startsWith('data:')) {
      const parts = val.split(',')
      return parts[1] || null
    }
    return val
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

  const handleToggleFollow = async () => {
    const currentEmail = localStorage.getItem('userEmail')
    if (!currentEmail) { alert('Lütfen giriş yapın.'); navigate('/'); return }
    if (!email || currentEmail === email) return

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

      // takip/durumu değiştiğinde sayıları güncelle (basit yeniden fetch)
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
  }

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (error) return <div className={styles.center}>Hata: {error}</div>
  if (!user) return <div className={styles.center}>Kullanıcı bulunamadı.</div>

  const currentEmail = typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null
  const showFollow = currentEmail && currentEmail !== email

  const gotoList = (type) => {
    navigate(`/user/${encodeURIComponent(email)}/${type}`)
  }

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>

        {/* Card-level kalp butonu */}
        {showFollow && (
          <button
            onClick={handleToggleFollow}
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
            {user.ProfilResmiBase64
              ? <img className={styles.avatar} src={`data:image/png;base64,${extractBase64(user.ProfilResmiBase64)}`} alt="Profil" />
              : <div className={styles.avatarPlaceholder}>{(user.KullaniciAdi || user.Email || 'U').charAt(0).toUpperCase()}</div>
            }
          </div>

          <div className={styles.mainInfo}>
            <h2 className={styles.name}>{(user.Isim || '') + (user.Soyisim ? ' ' + user.Soyisim : '')}</h2>
            <div style={{display:'flex', gap:8, alignItems:'center', marginTop:8}}>
              <div className={styles.handle}>@{user.KullaniciAdi || '-'}</div>
            </div>

            {/* Takip sayıları (tıklanabilir) */}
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
            <div className={styles.value}>{user.DogumTarihi ? String(user.DogumTarihi).split('T')[0] : '-'}</div>
          </div>
        </div>

        {/* Biyografi kartı eklendi */}
        <div className={styles.libraryCard} style={{marginTop:12}}>
          <div className={styles.libraryHeader}>
            <strong>Biyografi</strong>
          </div>
          <div className={styles.bioDisplay}>
            {user.Biyografi ? user.Biyografi : <span style={{color:'#999'}}>Henüz biyografi yok.</span>}
          </div>
        </div>

      </div>
    </div>
  )
}

export default UserProfile