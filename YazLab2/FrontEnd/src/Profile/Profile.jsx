import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Profile.module.css'

function Profile() {
  const navigate = useNavigate()
  const email = localStorage.getItem('userEmail')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editMode, setEditMode] = useState(false)
  const [form, setForm] = useState({
    Isim: '',
    Soyisim: '',
    KullaniciAdi: '',
    DogumTarihi: '',
    ProfilResmiBase64: null
  })

  const getField = (obj, ...keys) => {
    if (!obj) return undefined
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] !== null && obj[k] !== undefined) {
        return obj[k]
      }
    }
    return undefined
  }

  // Tarihten sadece tarih kısmını alır (T veya boşluk ayırıcılarını destekler)
  const formatDate = (raw) => {
    if (!raw) return null
    try {
      // Eğer sunucu "2023-05-01T00:00:00" veya "2023-05-01 00:00:00" dönerse ilk 10 karakter tarih olur
      if (typeof raw === 'string') {
        const tIndex = raw.indexOf('T')
        if (tIndex > 0) return raw.substring(0, tIndex)
        const spaceIndex = raw.indexOf(' ')
        if (spaceIndex > 0) return raw.substring(0, spaceIndex)
        // Bazı durumlarda "yyyy-MM-dd" zaten gelir
        // fallback: Date parse -> locale string (TR)
        const d = new Date(raw)
        if (!isNaN(d)) return d.toLocaleDateString('tr-TR')
        return raw
      }
      // Eğer Date objesi gelirse
      if (raw instanceof Date && !isNaN(raw)) return raw.toLocaleDateString('tr-TR')
      return String(raw)
    } catch {
      return String(raw)
    }
  }

  useEffect(() => {
    if (!email) {
      alert('Giriş yapılmamış. Lütfen giriş yapın.')
      navigate('/')
      return
    }

    const fetchProfile = async () => {
      try {
        setLoading(true)
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`)
        if (!res.ok) {
          const err = await res.json().catch(()=>({ mesaj: 'Profil alınamadı' }))
          throw new Error(err.mesaj || 'Profil isteği başarısız')
        }
        const data = await res.json()
        const raw = data.kullanici || data || {}

        const normalized = {
          Isim: getField(raw, 'Isim', 'isim', 'firstName', 'first_name') || '',
          Soyisim: getField(raw, 'Soyisim', 'soyisim', 'lastName', 'last_name') || '',
          KullaniciAdi: getField(raw, 'KullaniciAdi', 'kullaniciAdi', 'username', 'userName') || '',
          Email: getField(raw, 'Email', 'email') || email,
          DogumTarihi: getField(raw, 'DogumTarihi', 'dogumTarihi', 'dogum_tarihi') || '',
          ProfilResmiBase64: getField(raw, 'ProfilResmiBase64', 'profilResmiBase64', 'profilResmi') || null
        }

        setUser(normalized)
        setForm({
          Isim: normalized.Isim,
          Soyisim: normalized.Soyisim,
          KullaniciAdi: normalized.KullaniciAdi,
          DogumTarihi: normalized.DogumTarihi,
          ProfilResmiBase64: normalized.ProfilResmiBase64
        })
      } catch (err) {
        console.error(err)
        alert('Profil alınamadı: ' + err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [email, navigate])

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result === 'string') {
        // data URL: "data:image/png;base64,AAA..."
        const base64 = result.split(',')[1] || ''
        // set both form and preview in user state for immediate feedback
        setForm(f => ({ ...f, ProfilResmiBase64: base64 }))
        setUser(u => ({ ...u, ProfilResmiBase64: base64 }))
      }
    }
    reader.readAsDataURL(file)
  }

  const handleChange = (key, value) => {
    setForm(f => ({ ...f, [key]: value }))
  }

  const handleSave = async () => {
    try {
      // payload alan isimleri backend model ile uyumlu: Email, Isim, Soyisim, KullaniciAdi, DogumTarihi, ProfilResmiBase64
      const payload = {
        Email: email,
        Isim: form.Isim || undefined,
        Soyisim: form.Soyisim || undefined,
        KullaniciAdi: form.KullaniciAdi || undefined,
        DogumTarihi: form.DogumTarihi || undefined,
        ProfilResmiBase64: form.ProfilResmiBase64 || undefined
      }

      console.log('Gönderilen payload:', payload)

      const res = await fetch('http://localhost:5000/api/auth/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const responseBody = await res.text().catch(()=>null)
      let parsed = null
      try { parsed = responseBody ? JSON.parse(responseBody) : null } catch(e){ parsed = { raw: responseBody } }

      console.log('Sunucu yanıtı (status):', res.status, parsed)

      if (!res.ok) {
        // Backend hata mesajını kullan
        const mesaj = parsed?.mesaj || parsed?.message || `Güncelleme hatası: ${res.status}`
        throw new Error(mesaj)
      }

      // Başarılıysa dönen kullanıcıyı al ve UI'ı güncelle
      const raw = parsed?.kullanici || parsed || {}
      const updated = {
        Isim: getField(raw, 'Isim', 'isim') || '',
        Soyisim: getField(raw, 'Soyisim', 'soyisim') || '',
        KullaniciAdi: getField(raw, 'KullaniciAdi', 'kullaniciAdi', 'username') || '',
        Email: getField(raw, 'Email', 'email') || email,
        DogumTarihi: getField(raw, 'DogumTarihi', 'dogumTarihi') || '',
        ProfilResmiBase64: getField(raw, 'ProfilResmiBase64', 'profilResmiBase64') || null
      }

      setUser(updated)
      setForm({
        Isim: updated.Isim,
        Soyisim: updated.Soyisim,
        KullaniciAdi: updated.KullaniciAdi,
        DogumTarihi: updated.DogumTarihi,
        ProfilResmiBase64: updated.ProfilResmiBase64
      })
      setEditMode(false)

      // Opsiyonel: floating profile'ın anlık güncellemesi için localStorage'a da yazabilirsiniz.
      // localStorage.setItem('username', updated.KullaniciAdi)

      alert(parsed?.mesaj || 'Profil başarıyla güncellendi.')
    } catch (err) {
      console.error('Güncelleme hatası:', err)
      alert('Güncelleme hatası: ' + (err.message || err))
    }
  }

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (!user) return <div className={styles.center}>Kullanıcı bulunamadı.</div>

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>
        <button className={styles.editButton} onClick={() => setEditMode(v => !v)}>{editMode ? 'Vazgeç' : 'Profili Düzenle'}</button>

        <div className={styles.header}>
          <div className={styles.avatarWrap}>
            {user.ProfilResmiBase64
              ? <img className={styles.avatar} src={`data:image/png;base64,${user.ProfilResmiBase64}`} alt="Profil" />
              : <div className={styles.avatarPlaceholder}>{(user.KullaniciAdi || user.Email || 'U').charAt(0).toUpperCase()}</div>
            }
          </div>

          <div className={styles.mainInfo}>
            <h2 className={styles.name}>{(user.Isim || '') + ' ' + (user.Soyisim || '')}</h2>
            <div className={styles.handle}>@{user.KullaniciAdi || '-'}</div>
          </div>
        </div>

        {editMode ? (
          <div className={styles.editForm}>
            <label className={styles.fieldLabel}>İsim</label>
            <input className={styles.fieldInput} value={form.Isim} onChange={(e)=>handleChange('Isim', e.target.value)} />

            <label className={styles.fieldLabel}>Soyisim</label>
            <input className={styles.fieldInput} value={form.Soyisim} onChange={(e)=>handleChange('Soyisim', e.target.value)} />

            <label className={styles.fieldLabel}>Kullanıcı Adı</label>
            <input className={styles.fieldInput} value={form.KullaniciAdi} onChange={(e)=>handleChange('KullaniciAdi', e.target.value)} />

            <label className={styles.fieldLabel}>Doğum Tarihi</label>
            <input className={styles.fieldInput} type="date" value={form.DogumTarihi?.split('T')?.[0] || form.DogumTarihi} onChange={(e)=>handleChange('DogumTarihi', e.target.value)} />

            <label className={styles.fieldLabel}>Profil Resmi (PNG/JPG)</label>
            <input className={styles.fieldInput} type="file" accept="image/*" onChange={handleFile} />

            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button className={styles.saveBtn} onClick={handleSave}>Kaydet</button>
              <button className={styles.cancelBtn} onClick={() => setEditMode(false)}>İptal</button>
            </div>
          </div>
        ) : (
          <div className={styles.details}>
            <div className={styles.row}>
              <div className={styles.label}>E-posta</div>
              <div className={styles.value}>{user.Email || email}</div>
            </div>
            <div className={styles.row}>
              <div className={styles.label}>Doğum</div>
              <div className={styles.value}>{formatDate(user.DogumTarihi) || '-'}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Profile