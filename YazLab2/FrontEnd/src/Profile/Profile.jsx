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

  // Kütüphane
  const [kutuphane, setKutuphane] = useState([])
  const [showLibraryMenu, setShowLibraryMenu] = useState(false)
  const [libraryFilter, setLibraryFilter] = useState(null) // 1..4 veya null

  const getField = (obj, ...keys) => {
    if (!obj) return undefined
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] !== null && obj[k] !== undefined) {
        return obj[k]
      }
    }
    return undefined
  }

  const formatDate = (raw) => {
    if (!raw) return null
    try {
      if (typeof raw === 'string') {
        const tIndex = raw.indexOf('T')
        if (tIndex > 0) return raw.substring(0, tIndex)
        const spaceIndex = raw.indexOf(' ')
        if (spaceIndex > 0) return raw.substring(0, spaceIndex)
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

  // Güçlendirilmiş normalizasyon
  const safeNumber = (v) => {
    if (v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  const normalizeEntry = (raw) => {
    // raw beklenmedik tipte olabilir, önce null-check
    if (!raw) return null

    const entry = {}

    // Id ve Durum -> güvenli sayı
    entry.Id = safeNumber(raw.Id) ?? safeNumber(raw.id) ?? null
    entry.Durum = safeNumber(raw.Durum) ?? safeNumber(raw.durum) ?? null

    // Metadata: JSON string veya nesne olabilir
    let meta = null
    if (raw.Metadata !== undefined && raw.Metadata !== null) {
      try {
        if (typeof raw.Metadata === 'string') {
          meta = JSON.parse(raw.Metadata)
        } else {
          meta = raw.Metadata
        }
      } catch {
        meta = raw.Metadata
      }
    } else if (raw.metadata) {
      try {
        meta = typeof raw.metadata === 'string' ? JSON.parse(raw.metadata) : raw.metadata
      } catch {
        meta = raw.metadata
      }
    }

    // Baslik: öncelik doğrudan gönderilen Baslik, sonra metadata alanları
    const baslikFromRaw = raw.Baslik ?? raw.baslik ?? raw.Title ?? raw.title
    if (baslikFromRaw !== undefined && baslikFromRaw !== null) {
      entry.Baslik = String(baslikFromRaw)
    } else if (meta) {
      entry.Baslik = String(meta.title ?? meta.name ?? meta.original_title ?? 'Başlıksız')
    } else {
      entry.Baslik = 'Başlıksız'
    }

    // PosterUrl: öncelik PosterUrl, sonra metadata.poster_path (TMDB)
    const posterRaw = raw.PosterUrl ?? raw.posterUrl ?? raw.poster
    if (posterRaw) {
      entry.PosterUrl = String(posterRaw)
    } else if (meta) {
      if (meta.poster_path) entry.PosterUrl = `https://image.tmdb.org/t/p/w500${meta.poster_path}`
      else if (meta.poster) entry.PosterUrl = String(meta.poster)
      else entry.PosterUrl = null
    } else {
      entry.PosterUrl = null
    }

    // Diğer alanları olduğu gibi al (gerekirse kullanılacak)
    entry.ExternalId = safeNumber(raw.ExternalId) ?? safeNumber(raw.externalId) ?? null
    entry.MediaType = raw.MediaType ?? raw.mediaType ?? 'movie'
    entry.Metadata = meta

    return entry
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

    const fetchLibrary = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
        if (!res.ok) {
          // response text'i de al ve göster
          const txt = await res.text().catch(()=>null)
          throw new Error(txt || 'Kütüphane alınamadı')
        }
        const data = await res.json()
        const rawList = data.kutuphane || []
        const normalizedList = rawList.map(normalizeEntry).filter(Boolean)
        setKutuphane(normalizedList)
        console.debug('Kütüphane yüklendi:', normalizedList)
      } catch (err) {
        console.error('Kütüphane alınamadı', err)
        alert('Kütüphane alınamadı: ' + (err.message || err))
      }
    }

    fetchProfile()
    fetchLibrary()
  }, [email, navigate])

  // Kütüphane filtreleme - kolay kullanım için frontend filtre uygula
  const filteredKutuphane = libraryFilter ? kutuphane.filter(i => Number(i.Durum) === Number(libraryFilter)) : kutuphane

  const durums = {
    1: 'İzledim',
    2: 'İzleyeceğim',
    3: 'Okudum',
    4: 'Okuyacağım'
  }

  const toggleLibraryMenu = () => setShowLibraryMenu(v => !v)

  const applyFilter = (durum) => {
    setLibraryFilter(durum)
    setShowLibraryMenu(false)
  }

  const clearFilter = () => setLibraryFilter(null)

  const updateStatus = async (entryId, durum) => {
    try {
      const payload = { Email: email, EntryId: Number(entryId), Durum: Number(durum) }
      const res = await fetch('http://localhost:5000/api/library/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const bodyText = await res.text().catch(()=>null)
      let body = null
      try { body = bodyText ? JSON.parse(bodyText) : null } catch { body = { mesaj: bodyText } }
      if (!res.ok) throw new Error(body?.mesaj || bodyText || 'Güncelleme hatası')
      // Yenile
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı (güncelleme sonrası)')
      const data = await listRes.json()
      setKutuphane((data.kutuphane || []).map(normalizeEntry))
      alert('Durum güncellendi.')
    } catch (err) {
      console.error(err)
      alert('Durum güncellenemedi: ' + (err.message || err))
    }
  }

  const deleteEntry = async (entryId) => {
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return
    try {
      const payload = { Email: email, EntryId: Number(entryId) }
      const res = await fetch('http://localhost:5000/api/library/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const bodyText = await res.text().catch(()=>null)
      let body = null
      try { body = bodyText ? JSON.parse(bodyText) : null } catch { body = { mesaj: bodyText } }

      if (!res.ok) {
        // Backend'in döndürdüğü detay varsa göster
        throw new Error(body?.mesaj || bodyText || 'Silme hatası')
      }

      // Yenile
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı (silme sonrası)')
      const data = await listRes.json()
      setKutuphane((data.kutuphane || []).map(normalizeEntry))
      alert('Kayıt silindi.')
    } catch (err) {
      console.error('Silme başarısız', err)
      alert('Silme başarısız: ' + (err.message || err))
    }
  }

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result === 'string') {
        const base64 = result.split(',')[1] || ''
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
      const payload = {
        Email: email,
        Isim: form.Isim || undefined,
        Soyisim: form.Soyisim || undefined,
        KullaniciAdi: form.KullaniciAdi || undefined,
        DogumTarihi: form.DogumTarihi || undefined,
        ProfilResmiBase64: form.ProfilResmiBase64 || undefined
      }

      const res = await fetch('http://localhost:5000/api/auth/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const responseBody = await res.text().catch(()=>null)
      let parsed = null
      try { parsed = responseBody ? JSON.parse(responseBody) : null } catch(e){ parsed = { raw: responseBody } }

      if (!res.ok) {
        const mesaj = parsed?.mesaj || parsed?.message || `Güncelleme hatası: ${res.status}`
        throw new Error(mesaj)
      }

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
          <>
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

            {/* Kütüphanem Kartı */}
            <div className={styles.libraryCard}>
              <div className={styles.libraryHeader}>
                <strong>Kütüphanem</strong>
                <div style={{display:'flex', gap:8, alignItems:'center'}}>
                  <button className={styles.libBtn} onClick={toggleLibraryMenu}>Seçenekler ▾</button>
                  <button className={styles.libClear} onClick={clearFilter}>Filtreyi Temizle</button>
                </div>
              </div>

              {showLibraryMenu && (
                <div className={styles.libraryMenu}>
                  <button onClick={() => applyFilter(1)}>İzledim</button>
                  <button onClick={() => applyFilter(2)}>İzleyeceğim</button>
                  <button onClick={() => applyFilter(3)}>Okudum</button>
                  <button onClick={() => applyFilter(4)}>Okuyacağım</button>
                </div>
              )}

              <div className={styles.libraryList}>
                {filteredKutuphane.length === 0 ? (
                  <div className={styles.libraryEmpty}>Kütüphaneniz boş.</div>
                ) : (
                  filteredKutuphane.map(item => (
                    <div key={item.Id ?? Math.random()} className={styles.libraryItem}>
                      <div className={styles.libraryItemLeft}>
                        <img src={item.PosterUrl || 'https://via.placeholder.com/60x90?text=Resim'} alt={item.Baslik} />
                      </div>
                      <div className={styles.libraryItemMid}>
                        <div className={styles.libraryTitle}>{item.Baslik}</div>
                        <div className={styles.libraryMeta}>{durums[item.Durum] || item.Durum}</div>
                      </div>
                      <div className={styles.libraryActions}>
                        <button onClick={() => updateStatus(item.Id, item.Durum === 1 ? 2 : 1)} title="Durum değiştir">
                          {item.Durum === 1 ? 'İzleyeceğim yap' : 'İzledim yap'}
                        </button>
                        <button onClick={() => deleteEntry(item.Id)} className={styles.deleteBtn}>Sil</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default Profile