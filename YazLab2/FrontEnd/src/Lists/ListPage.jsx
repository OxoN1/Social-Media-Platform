import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { fetchUserLists, fetchListItems, removeListItem } from '../ListsApi'
import styles from '../Profile/Profile.module.css'

export default function ListPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState([])
  const [listName, setListName] = useState('')
  const [listDesc, setListDesc] = useState('')
  const [error, setError] = useState(null)
  const email = localStorage.getItem('userEmail')

  useEffect(() => {
    const load = async () => {
      if (!email) { setError('Giriş yapılmamış'); setLoading(false); return }
      setLoading(true)
      try {
        const listsRes = await fetchUserLists(email)
        const lists = listsRes.lists || []
        const idStr = String(id)
        const found = lists.find(l => {
          const candidate = l?.Id ?? l?.id ?? l?.ID
          if (candidate === undefined || candidate === null) return false
          return String(candidate) === idStr
        })

        if (found) {
          setListName(found.Name || found.name || '')
          setListDesc(found.Description || found.description || '')
        } else {
          console.warn('[ListPage] Liste bulunamadı. Gelen listeler:', lists, 'Aranan id:', id)
          setListName('Bilinmeyen Liste')
          setListDesc('')
        }

        const itemsRes = await fetchListItems(email, Number(id))
        setItems(itemsRes.items || [])
      } catch (err) {
        console.error('Liste yüklenemedi', err)
        setError('Liste yüklenemedi')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, email])

  // item: tam öğe objesi. remove backend DB satır Id'sine (KullaniciListItem.Id) ihtiyaç duyar.
  const handleRemove = async (item) => {
    if (!confirm('Bu öğeyi listeden çıkarmak istiyor musunuz?')) return

    // Güvenli Id çıkarma: DB satır Id'si beklenir (it.Id)
    const itemIdRaw = item?.Id ?? item?.id ?? item?.ItemId ?? item?.itemId ?? null
    const itemId = itemIdRaw !== null && itemIdRaw !== undefined ? Number(itemIdRaw) : NaN
    if (!Number.isFinite(itemId) || itemId <= 0) {
      alert('Öğe kimliği (ItemId) bulunamadı. Konsolu kontrol edin.')
      console.debug('[ListPage.handleRemove] Eksik item id', { item })
      return
    }

    try {
      const payloadPreview = { Email: email, ListId: Number(id), ItemId: itemId }
      console.debug('[ListPage.handleRemove] Remove payload:', payloadPreview)

      const res = await removeListItem(email, Number(id), itemId)
      const text = await res.text().catch(()=>null)
      let body = null
      try { body = text ? JSON.parse(text) : null } catch { body = { raw: text } }

      if (!res.ok) {
        console.warn('[ListPage.handleRemove] remove-item failed', { status: res.status, body })
        // Backend'in döndürdüğü mesajı kullanıcıya açıkla
        const serverMsg = body?.mesaj || body?.message || body?.error || (body && JSON.stringify(body)) || text || `HTTP ${res.status}`
        throw new Error(serverMsg)
      }

      // Başarılı -> listeyi yeniden yükle
      const itemsRes = await fetchListItems(email, Number(id))
      setItems(itemsRes.items || [])
      alert('Öğe kaldırıldı.')
    } catch (err) {
      console.error('[ListPage.handleRemove] error', err)
      alert('Öğe kaldırılamadı: ' + (err.message || err))
    }
  }

  const handleItemClick = (it) => {
    const media = (it.MediaType || it.mediaType || '').toString().toLowerCase()
    const external = it.ExternalId ?? it.externalId ?? it.Id ?? it.id
    if (media === 'movie') {
      if (external) navigate(`/movie/${external}`)
      else alert('Film kimliği bulunamadı.')
    } else if (media === 'book') {
      if (external) navigate(`/book/${external}`)
      else alert('Kitap kimliği bulunamadı.')
    } else if (media === 'anime') {
      if (external) navigate(`/anime/${external}`)
      else alert('Anime kimliği bulunamadı.')
    } else {
      const meta = it.Metadata || it.metadata
      const maybeId = (meta && (meta.id || meta.movie_id || meta.mal_id)) ?? external
      if (maybeId) navigate(`/movie/${maybeId}`)
      else alert('Detay sayfasına gidilemedi: tür veya id eksik.')
    }
  }

  if (loading) return <div className={styles.center}>Yükleniyor...</div>
  if (error) return <div className={styles.center}>Hata: {error}</div>

  return (
    <div className={styles.center}>
      <div className={styles.card} style={{maxWidth:900}}>
        <button className={styles.backButton} onClick={() => navigate(-1)}>← Geri</button>
        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, marginBottom:12}}>
          <div>
            <h2 style={{margin:0}}>{listName}</h2>
            {listDesc && <div style={{color:'#bbb', fontSize:13}}>{listDesc}</div>}
          </div>
        </div>

        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:12}}>
          {items.length === 0 ? (
            <div style={{color:'#bbb', padding:20}}>Liste boş.</div>
          ) : items.map((it, idx) => {
            let meta = null
            if (it.Metadata || it.metadata) {
              try {
                meta = typeof it.Metadata === 'string' ? JSON.parse(it.Metadata) : (typeof it.metadata === 'string' ? JSON.parse(it.metadata) : (it.Metadata || it.metadata))
              } catch {
                meta = it.Metadata || it.metadata
              }
            }

            const title =
              it.Baslik ??
              it.baslik ??
              it.Title ??
              it.title ??
              (meta ? (meta.title || meta.name || meta.original_title) : null) ??
              'Başlıksız'

            const posterFromMeta =
              meta?.poster_path ? `https://image.tmdb.org/t/p/w500${meta.poster_path}` :
              meta?.poster || meta?.posterUrl || meta?.poster_path || null

            const poster =
              it.PosterUrl ??
              it.posterUrl ??
              it.poster ??
              posterFromMeta ??
              null

            const stableKey = `${it.Id ?? it.ExternalId ?? title.replace(/\s+/g,'-')}-${idx}`

            return (
              <div
                key={stableKey}
                onClick={() => handleItemClick(it)}
                style={{background:'rgba(255,255,255,0.02)', borderRadius:8, overflow:'hidden', display:'flex', flexDirection:'column', cursor: 'pointer'}}
              >
                <div style={{height:220, background:'#111', display:'flex', alignItems:'center', justifyContent:'center'}}>
                  {poster ? <img src={poster} alt={title} style={{width:'100%', height:'100%', objectFit:'cover'}} /> : <div style={{color:'#888'}}>{title}</div>}
                </div>
                <div style={{padding:10, display:'flex', flexDirection:'column', gap:6}}>
                  <div style={{fontWeight:700}}>{title}</div>
                  <div style={{fontSize:12, color:'#bbb'}}>{it.MediaType ?? it.mediaType ?? '-'}</div>
                  <div style={{display:'flex', justifyContent:'flex-end', marginTop:6}}>
                    <button
                      className={styles.deleteBtn}
                      onClick={(e) => { e.stopPropagation(); handleRemove(it); }}
                    >
                      Çıkar
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}