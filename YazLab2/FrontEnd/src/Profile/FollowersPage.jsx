import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styles from './Profile.module.css'

export default function FollowersPage() {
  const { email, listType } = useParams() // listType: 'followers' veya 'following'
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState([])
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
    const load = async () => {
      if (!email) { setError('E-posta eksik'); setLoading(false); return }
      setLoading(true)
      try {
        const endpoint = listType === 'following' ? 'following' : 'followers'
        const res = await fetch(`http://localhost:5000/api/auth/${endpoint}?email=${encodeURIComponent(email)}`)
        if (!res.ok) {
          const txt = await res.text().catch(()=>null)
          throw new Error(txt || 'Liste alınamadı')
        }
        const data = await res.json()
        const raw = data.takipciler || data.takipEdilenler || []
        setItems(raw)
      } catch (err) {
        console.error('FollowersPage hata', err)
        setError(err.message || 'Hata')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [email, listType])

  const formatUserDisplay = (u) => {
    const isim = (u.Isim || u.isim || '').trim()
    const soyisim = (u.Soyisim || u.soyisim || '').trim()
    const kullaniciAdi = (u.KullaniciAdi || u.kullaniciAdi || u.username || '').trim()
    const mail = (u.Email || u.email || '').trim()

    const fullName = (isim || soyisim) ? `${isim}${soyisim ? ' ' + soyisim : ''}`.trim() : ''
    const localPart = mail ? mail.split('@')[0] : ''

    const displayName = fullName || kullaniciAdi || localPart || mail || 'İsimsiz'
    const handle = kullaniciAdi || localPart || '-'
    const avatarInitial = ((kullaniciAdi || localPart || displayName || 'U').charAt(0) || 'U').toUpperCase()

    // avatar: backend'ten gelen alan hem saf base64 hem de "data:..." olabilir
    let avatarSrc = null
    const rawImg = u.ProfilResmiBase64 || u.profilResmiBase64 || u.ProfilResmi || u.profilResmi
    if (rawImg) {
      if (typeof rawImg === 'string' && rawImg.startsWith('data:')) {
        avatarSrc = rawImg
      } else {
        const b64 = extractBase64(rawImg)
        if (b64) avatarSrc = `data:image/png;base64,${b64}`
      }
    }

    return { displayName, handle, avatarInitial, avatarSrc, email: mail }
  }

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (error) return <div className={styles.center}>Hata: {error}</div>

  return (
    <div className={styles.center}>
      <div className={styles.card} style={{maxWidth:800}}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>
        <h3 style={{marginTop:8}}>{listType === 'following' ? 'Takip Edilenler' : 'Takipçiler'}</h3>

        {items.length === 0 ? (
          <div style={{color:'#bbb', padding:16}}>Liste boş.</div>
        ) : (
          <div style={{display:'flex', flexDirection:'column', gap:8, marginTop:8}}>
            {items.map((u, idx) => {
              const { displayName, handle, avatarInitial, avatarSrc, email: targetEmail } = formatUserDisplay(u)

              const openProfile = () => {
                if (!targetEmail) {
                  alert('Bu kullanıcının e-posta bilgisi yok. Profil açılamıyor.')
                  return
                }
                navigate(`/user/${encodeURIComponent(targetEmail)}`)
              }

              return (
                <div key={u.Email ?? u.id ?? u.Id ?? idx} style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:8, background:'rgba(255,255,255,0.02)', borderRadius:8}}>
                  <div style={{display:'flex', alignItems:'center', gap:12, cursor: targetEmail ? 'pointer' : 'default'}} onClick={openProfile}>
                    <div style={{width:48, height:48, borderRadius:8, overflow:'hidden', background:'#222', display:'flex', alignItems:'center', justifyContent:'center'}}>
                      {avatarSrc ? <img src={avatarSrc} alt={displayName} style={{width:'100%', height:'100%', objectFit:'cover'}} /> : <div style={{color:'#999', fontWeight:700}}>{avatarInitial}</div>}
                    </div>
                    <div style={{display:'flex', flexDirection:'column', minWidth:0}}>
                      <div style={{fontWeight:700, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:360}}>{displayName}</div>
                      <div style={{fontSize:13, color:'#bbb'}}>@{handle}</div>
                    </div>
                  </div>

                  <div style={{display:'flex', gap:8}}>
                    <button className={styles.libBtn} onClick={openProfile}>Profili Aç</button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}