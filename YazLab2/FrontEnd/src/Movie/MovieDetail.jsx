import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styles from './MovieDetail.module.css'
import { fetchUserLists, createList, addItemToList } from '../ListsApi'

function MovieDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isLiked, setIsLiked] = useState(false)
  const [showCommentBox, setShowCommentBox] = useState(false)
  const [comment, setComment] = useState('')
  const [userRating, setUserRating] = useState(0)
  const [hoveredStar, setHoveredStar] = useState(0)
  const [comments, setComments] = useState([])

  // Liste modal state
  const [showListModal, setShowListModal] = useState(false)
  const [lists, setLists] = useState([])
  const [loadingLists, setLoadingLists] = useState(false)
  const [creatingList, setCreatingList] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [newListDesc, setNewListDesc] = useState('')
  const [selectedListId, setSelectedListId] = useState(null)
  const [addingToList, setAddingToList] = useState(false)

  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true)
      setError(null)
      
      try {
        // Film detayını getir
        const detailRes = await fetch(`http://localhost:5000/api/movies/detay/${id}`)
        if (!detailRes.ok) throw new Error('Detay alınamadı')
        const detailJson = await detailRes.json()
        setData(detailJson)

        // Kullanıcı durumu ve yorumlar (orijinal kod)
        const email = localStorage.getItem('userEmail')
        if (email) {
          try {
            const statusRes = await fetch(`http://localhost:5000/api/movies/${id}/user-status?email=${encodeURIComponent(email)}`)
            if (statusRes.ok) {
              const status = await statusRes.json()
              setIsLiked(status.isLiked || false)
              setUserRating(status.rating || 0)
            } else {
              setIsLiked(false)
              setUserRating(0)
            }
          } catch (err) {
            console.error('Kullanıcı durumu alınamadı:', err)
            setIsLiked(false)
            setUserRating(0)
          }
        }

        try {
          const commentsRes = await fetch(`http://localhost:5000/api/movies/${id}/comments`)
          if (commentsRes.ok) {
            const commentsData = await commentsRes.json()
            setComments(Array.isArray(commentsData) ? commentsData : [])
          } else {
            setComments([])
          }
        } catch (err) {
          console.error('Yorumlar alınamadı:', err)
          setComments([])
        }

      } catch (err) {
        console.error('Veri yükleme hatası:', err)
        setError(err.message || 'Hata')
      } finally {
        setLoading(false)
      }
    }

    fetchAllData()
  }, [id])

  // Beğenme fonksiyonu
  const handleLike = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    try {
      const response = await fetch('http://localhost:5000/api/movies/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Email: email, MovieId: id, IsLiked: !isLiked })
      })
      if (!response.ok) throw new Error('Beğeni işlemi başarısız')
      setIsLiked(!isLiked)
      alert(isLiked ? 'Beğeni kaldırıldı' : 'Film beğenildi!')
    } catch (err) {
      console.error(err)
      alert('Beğeni işlemi başarısız: ' + (err.message || err))
    }
  }

  // Yorum gönderme fonksiyonu
  const handleSubmitComment = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!comment.trim()) { alert('Lütfen bir yorum yazın.'); return }
    try {
      const response = await fetch('http://localhost:5000/api/movies/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Email: email, MovieId: id, Comment: comment })
      })
      if (!response.ok) throw new Error('Yorum gönderilemedi')
      alert('Yorum başarıyla eklendi!')
      setComment(''); setShowCommentBox(false)
      const res = await fetch(`http://localhost:5000/api/movies/${id}/comments`)
      if (res.ok) {
        const commentsData = await res.json()
        setComments(Array.isArray(commentsData) ? commentsData : [])
      }
    } catch (err) {
      console.error(err)
      alert('Yorum gönderme başarısız: ' + (err.message || err))
    }
  }

  // Puan verme fonksiyonu
  const handleRating = async (rating) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    try {
      const response = await fetch('http://localhost:5000/api/movies/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Email: email, MovieId: id, Rating: rating })
      })
      if (!response.ok) throw new Error('Puanlama başarısız')
      setUserRating(rating)
      alert(`Film ${rating} yıldız ile puanlandı!`)
    } catch (err) {
      console.error(err)
      alert('Puanlama başarısız: ' + (err.message || err))
    }
  }

  // Yeni: ensureLibraryEntry — film için listede var mı kontrol, varsa durumu güncelle, yoksa ekle
  const ensureLibraryEntry = async (durum) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!data || !data.movie) { alert('Film bilgisi eksik'); return }

    try {
      // 1) Mevcut kütüphaneyi çek
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı')
      const listJson = await listRes.json()
      const items = listJson.kutuphane || []

      // Film kontrolü (ExternalId ve MediaType=movie)
      const movie = data.movie
      const existing = items.find(i => String(i.ExternalId) === String(movie.id) && (String(i.MediaType).toLowerCase() === 'movie' || String(i.MediaType).toLowerCase() === 'film'))

      if (existing) {
        // Varsa durumunu güncelle
        const updRes = await fetch('http://localhost:5000/api/library/update-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Email: email, EntryId: existing.Id, Durum: durum })
        })
        const updBody = await updRes.json().catch(()=>null)
        if (!updRes.ok) throw new Error(updBody?.mesaj || 'Güncelleme hatası')
        alert('Film durumu güncellendi.')
      } else {
        // Yoksa yeni ekle
        const payload = {
          Email: email,
          ExternalId: String(movie.id),
          MediaType: 'movie',
          Baslik: movie.title || movie.name || 'Başlıksız',
          PosterUrl: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
          Durum: durum,
          Metadata: JSON.stringify(movie)
        }

        const addRes = await fetch('http://localhost:5000/api/library/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
        const addBody = await addRes.json().catch(()=>null)
        if (!addRes.ok) throw new Error(addBody?.mesaj || 'Ekleme hatası')
        alert('Kütüphaneye eklendi.')
      }
    } catch (err) {
      console.error(err)
      alert('İşlem başarısız: ' + (err.message || err))
    }
  }

  // --- LİSTE MODAL FONKSİYONLARI ---
  const openListModal = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    setShowListModal(true)
    setLoadingLists(true)
    try {
      const res = await fetchUserLists(email)
      setLists(res.lists || [])
    } catch (err) {
      console.error('Listeler alınamadı', err)
      alert('Listeler alınamadı')
    } finally {
      setLoadingLists(false)
    }
  }

  const submitNewList = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!newListName || !newListName.trim()) { alert('Liste adı gerekli'); return }
    setCreatingList(true)
    try {
      const res = await createList(email, newListName.trim(), newListDesc?.trim() || null)
      const text = await res.text().catch(()=>null)
      let json = null
      try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
      if (!res.ok) {
        // sunucunun döndürdüğü mesaj varsa göster
        throw new Error(json?.mesaj || json?.message || text || `HTTP ${res.status}`)
      }
      // yenile listeler
      const all = await fetchUserLists(email)
      setLists(all.lists || [])
      setNewListName(''); setNewListDesc(''); setCreatingList(false)
      alert('Liste oluşturuldu.')
    } catch (err) {
      console.error('create list error', err)
      setCreatingList(false)
      alert('Liste oluşturulamadı: ' + (err.message || err))
    }
  }

  const submitAddToList = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!selectedListId) { alert('Lütfen bir liste seçin.'); return }
    if (!data || !data.movie) { alert('Film bilgisi yok'); return }

    setAddingToList(true)
    try {
      const movie = data.movie
      const payload = {
        Email: email,
        ListId: Number(selectedListId),
        ExternalId: String(movie.id),
        MediaType: 'movie',
        Baslik: movie.title,
        PosterUrl: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
        Metadata: JSON.stringify(movie)
      }
      const res = await addItemToList(payload)
      const text = await res.text().catch(()=>null)
      let json = null
      try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
      if (!res.ok) {
        throw new Error(json?.mesaj || json?.message || text || `HTTP ${res.status}`)
      }
      alert('Öğe listeye eklendi.')
      setShowListModal(false)
      setSelectedListId(null)
    } catch (err) {
      console.error('add to list error', err)
      alert('Ekleme başarısız: ' + (err.message || err))
    } finally {
      setAddingToList(false)
    }
  }

  if (loading) return <div className={styles.container}>Yükleniyor...</div>
  if (error) return <div className={styles.container}>Hata: {error}</div>
  if (!data || !data.movie) return <div className={styles.container}>Film bulunamadı.</div>

  const movie = data.movie
  const credits = data.credits || {}
  const directors = (credits.crew || []).filter(c => (c.job === 'Director' || c.job === 'Yönetmen')).map(c => c.name)
  const cast = (credits.cast || []).slice(0, 8).map(c => ({ name: c.name, character: c.character }))
  const genres = (movie.genres || {}).map(g => g.name).join(', ')
  const year = movie.release_date ? movie.release_date.split('-')[0] : ''
  const poster = movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null

  // Basit inline modal stilleri (hızlı çözüm)
  const overlayStyle = { position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1200 }
  const modalStyle = { background:'#2c2c2c', color:'#fff', padding:20, borderRadius:12, width:520, maxWidth:'calc(100% - 32px)', boxShadow:'0 12px 40px rgba(0,0,0,0.6)' }
  // grid içinde scroll olacak şekilde container style; fixed maxHeight ile kaydırma sağlar
  const listGridScrollStyle = { display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:10, maxHeight:220, overflowY:'auto', paddingRight:8, marginBottom:12 }
  const listButtonStyle = (active) => ({
    height:56,
    display:'flex',
    alignItems:'center',
    justifyContent:'center',
    padding:10,
    borderRadius:10,
    cursor:'pointer',
    userSelect:'none',
    textAlign:'center',
    fontWeight:700,
    background: active ? 'linear-gradient(135deg, #00d9ff 0%, #774dda 100%)' : '#2c2c2c',
    color: active ? '#fff' : '#e6e6e6',
    border: active ? 'none' : '1px solid rgba(255,255,255,0.06)',
    boxShadow: active ? '0 8px 20px rgba(119,77,218,0.25)' : 'none'
  })

  return (
    <div className={styles.container}>
      <button className={styles.backBtn} onClick={() => navigate(-1)}>← Geri</button>

      <div className={styles.content}>
        <div className={styles.posterWrap}>
          {poster ? <img src={poster} alt={movie.title} className={styles.poster} /> : <div className={styles.noPoster}>Resim yok</div>}
        </div>

        <div className={styles.info}>
          <h1 className={styles.title}>{movie.title} {year ? `(${year})` : ''}</h1>
          {movie.tagline && <p className={styles.tagline}>{movie.tagline}</p>}
          <p className={styles.overview}>{movie.overview}</p>

          <div className={styles.meta}>
            <div><strong>Yönetmen:</strong> {directors.length ? directors.join(', ') : '-'}</div>
            <div><strong>Oyuncular:</strong> {cast.length ? cast.map(c => `${c.name} as ${c.character}`).join(', ') : '-'}</div>
            <div><strong>Türler:</strong> {genres || '-'}</div>
            <div><strong>Süre:</strong> {movie.runtime ? `${movie.runtime} dk` : '-'}</div>
            <div><strong>Puan:</strong> {movie.vote_average ?? '-'}</div>
            {movie.homepage && <div><a href={movie.homepage} target="_blank" rel="noreferrer">Resmi Site</a></div>}
          </div>

          <div className={styles.libraryButtons}>
            <button className={styles.primaryBtn} onClick={() => ensureLibraryEntry(1)}>İzledim</button>
            <button className={styles.secondaryBtn} onClick={() => ensureLibraryEntry(2)}>İzleyeceğim</button>
            <button className={styles.secondaryBtn} onClick={openListModal}>Listeye Ekle</button>
          </div>

          {/* Mevcut etkileşim / yorum / puan bölümleri (aynı) */}
          <div className={styles.interactionSection}>
            <button className={styles.likeButton} onClick={handleLike} title={isLiked ? 'Beğeniyi Kaldır' : 'Beğen'}>
              <svg className={styles.likeIcon} viewBox="0 0 24 24" fill={isLiked ? '#ff3b30' : 'none'} stroke={isLiked ? '#ff3b30' : '#fff'} strokeWidth="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              {isLiked ? 'Beğenildi' : 'Beğen'}
            </button>
            <button className={styles.commentButton} onClick={() => setShowCommentBox(!showCommentBox)} title="Yorum Yap">Yorum Yap</button>

            <div className={styles.ratingSection}>
              <span className={styles.ratingLabel}>Puanla:</span>
              <div className={styles.stars}>
                {[1,2,3,4,5,6,7,8,9,10].map(star => (
                  <svg key={star} className={styles.starIcon} viewBox="0 0 24 24"
                    fill={star <= (hoveredStar || userRating) ? '#ffd700' : 'none'}
                    stroke="#ffd700" strokeWidth="2"
                    onClick={() => handleRating(star)} onMouseEnter={() => setHoveredStar(star)} onMouseLeave={() => setHoveredStar(0)}>
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                ))}
              </div>
              {userRating > 0 && <span className={styles.ratingValue}>({userRating}/10)</span>}
            </div>
          </div>

          {showCommentBox && (
            <div className={styles.commentBox}>
              <textarea className={styles.commentTextarea} placeholder="Yorumunuzu yazın..." value={comment} onChange={(e)=>setComment(e.target.value)} rows="4"/>
              <div className={styles.commentActions}>
                <button className={styles.submitCommentBtn} onClick={handleSubmitComment}>Gönder</button>
                <button className={styles.cancelCommentBtn} onClick={() => { setShowCommentBox(false); setComment('') }}>İptal</button>
              </div>
            </div>
          )}

          {comments.length > 0 && (
            <div className={styles.commentsSection}>
              <h3 className={styles.commentsTitle}>Yorumlar ({comments.length})</h3>
              <div className={styles.commentsList}>
                {comments.map((c, i) => (
                  <div key={i} className={styles.commentItem}>
                    <div className={styles.commentHeader}>
                      <span className={styles.commentAuthor}>{c.userName}</span>
                      <span className={styles.commentDate}>{new Date(c.createdAt).toLocaleDateString('tr-TR', { year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' })}</span>
                    </div>
                    <p className={styles.commentText}>{c.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Liste modal */}
      {showListModal && (
        <div style={overlayStyle} onClick={() => setShowListModal(false)}>
          <div style={modalStyle} onClick={(e)=>e.stopPropagation()}>
            <div style={{fontWeight:800, marginBottom:10}}>Listeye Ekle</div>

            {loadingLists ? (<div>Listeler yükleniyor...</div>) : (
              <>
                {lists.length === 0 ? (
                  <div style={{marginBottom:10}}>Henüz liste yok. Yeni liste oluşturabilirsiniz.</div>
                ) : (
                  <div style={listGridScrollStyle}>
                    {lists.map((l, idx) => {
                      const lid = Number(l.Id || l.id || 0)
                      const name = l.Name ?? l.name ?? 'Liste'
                      const active = selectedListId === lid
                      return (
                        <button key={lid || `list-${idx}`} type="button" onClick={() => setSelectedListId(lid)} style={listButtonStyle(active)}>{name}</button>
                      )
                    })}
                  </div>
                )}
              </>
            )}

            {/* Yeni liste form */}
            {creatingList ? (
              <div style={{marginBottom:10}}>Oluşturuluyor...</div>
            ) : (
              <>
                <div style={{display:'flex', gap:8, marginBottom:8}}>
                  <input placeholder="Yeni liste adı" value={newListName} onChange={(e)=>setNewListName(e.target.value)} style={{flex:1, padding:8, borderRadius:6, background:'#1f1f1f', color:'#fff', border:'1px solid #444'}} />
                  <button onClick={submitNewList} style={{padding:'8px 12px', borderRadius:6, background:'#0a84ff', color:'#fff'}}>Oluştur</button>
                </div>
                <input placeholder="Açıklama (opsiyonel)" value={newListDesc} onChange={(e)=>setNewListDesc(e.target.value)} style={{width:'100%', padding:8, borderRadius:6, background:'#1f1f1f', color:'#fff', border:'1px solid #444', marginBottom:8}} />
              </>
            )}

            <div style={{display:'flex', justifyContent:'flex-end', gap:8}}>
              <button onClick={() => { setShowListModal(false); setSelectedListId(null) }} style={{padding:'8px 12px', borderRadius:6, background:'transparent', color:'#ddd', border:'1px solid rgba(255,255,255,0.06)'}}>Kapat</button>
              <button onClick={submitAddToList} disabled={addingToList} style={{padding:'8px 12px', borderRadius:6, background:'#0a84ff', color:'#fff'}}>{addingToList ? 'Ekleniyor...' : 'Seçili Listeye Ekle'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MovieDetail