import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import styles from './Profile.module.css'

function UserProfile() {
  const { email } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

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
          ProfilResmiBase64: raw.ProfilResmiBase64 || raw.profilResmiBase64 || raw.profilResmi || null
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

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (error) return <div className={styles.center}>Hata: {error}</div>
  if (!user) return <div className={styles.center}>Kullanıcı bulunamadı.</div>

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>

        <div className={styles.header}>
          <div className={styles.avatarWrap}>
            {user.ProfilResmiBase64
              ? <img className={styles.avatar} src={`data:image/png;base64,${extractBase64(user.ProfilResmiBase64)}`} alt="Profil" />
              : <div className={styles.avatarPlaceholder}>{(user.KullaniciAdi || user.Email || 'U').charAt(0).toUpperCase()}</div>
            }
          </div>

          <div className={styles.mainInfo}>
            <h2 className={styles.name}>{(user.Isim || '') + ' ' + (user.Soyisim || '')}</h2>
            <div className={styles.handle}>@{user.KullaniciAdi || '-'}</div>
          </div>
        </div>

        <div className={styles.details}>
          <div className={styles.row}>
            <div className={styles.label}>E-posta</div>
            <div className={styles.value}>{user.Email}</div>
          </div>
          <div className={styles.row}>
            <div className={styles.label}>Doğum</div>
            <div className={styles.value}>{user.DogumTarihi ? String(user.DogumTarihi).split('T')[0] : '-'}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default UserProfile