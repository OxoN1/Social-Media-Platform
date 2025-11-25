import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Home.module.css'

function Home() {
  const navigate = useNavigate()
  const [username, setUsername] = useState(null)
  const [avatarBase64, setAvatarBase64] = useState(null)
  const [loading, setLoading] = useState(true)

  // Sadece email localStorage'da saklı olmalı (login ekranı)
  const email = localStorage.getItem('userEmail') || null

  useEffect(() => {
    if (!email) {
      // Giriş yapılmamışsa giriş sayfasına yönlendir
      navigate('/')
      return
    }

    // Her açılışta direkt backend'den kullanıcı profili verilerini çek
    const fetchProfile = async () => {
      setLoading(true)
      try {
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`)
        if (!res.ok) {
          console.warn('Profil isteği başarısız', res.status)
          setUsername(null)
          setAvatarBase64(null)
          return
        }
        const data = await res.json()
        const raw = data.kullanici || data || {}

        // Backend alan isimleri farklı gelebilir, her iki formata da bak
        const serverUsername = raw.kullaniciAdi || raw.KullaniciAdi || raw.username || raw.Username || null
        const profilResmi = raw.ProfilResmiBase64 || raw.profilResmiBase64 || raw.profilResmi || null

        setUsername(serverUsername)
        setAvatarBase64(profilResmi) // null veya base64 string
      } catch (err) {
        console.error('Profil çekme hatası:', err)
        setUsername(null)
        setAvatarBase64(null)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [email, navigate])

  const cikisYap = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('userEmail')
    localStorage.removeItem('username')
    navigate('/')
  }

  const displayName = username || email || 'Kullanıcı'

  return (
    <div>
      <div className={styles.floatingProfile}>
        <div
          className={styles.profile}
          onClick={() => navigate('/profile')}
          title="Profile Git"
        >
          <div className={styles.avatar}>
            {avatarBase64
              ? <img src={`data:image/png;base64,${avatarBase64}`} alt="Profil" />
              : (displayName.charAt(0).toUpperCase())
            }
          </div>
          <div className={styles.profileName}>
            {loading ? 'Yükleniyor...' : displayName}
          </div>
        </div>

        <button className={styles.logoutBtn} onClick={cikisYap}>Çıkış</button>
      </div>

      <main className={styles.main}>
        {/* Ana içerik buraya gelecek */}
      </main>
    </div>
  )
}

export default Home