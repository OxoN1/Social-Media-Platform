import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import './AnimeDetail.css'
import { fetchUserLists, createList, addItemToList } from '../ListsApi'

function AnimeDetail() {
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
        // Anime detayını getir
        const detailRes = await fetch(`http://localhost:5000/api/anime/detail/${id}`)
        if (!detailRes.ok) throw new Error('Anime detayı alınamadı')
        const detailJson = await detailRes.json()
        setData(detailJson)

        // Kullanıcı durumunu getir
        const email = localStorage.getItem('userEmail')
        if (email) {
          try {
            const statusRes = await fetch(`http://localhost:5000/api/anime/${id}/user-status?email=${encodeURIComponent(email)}`)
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

        // Yorumları getir
        try {
          const commentsRes = await fetch(`http://localhost:5000/api/anime/${id}/comments`)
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

  // --- Yeni: ensureLibraryEntry (Anime için) ---
  const ensureLibraryEntry = async (durum) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!data) { alert('Anime bilgisi eksik'); return }

    try {
      // 1) Mevcut kütüphaneyi çek
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı')
      const listJson = await listRes.json()
      const items = listJson.kutuphane || []

      // Anime kontrolü (ExternalId ve MediaType=anime)
      const anime = data
      const existing = items.find(i => String(i.ExternalId) === String(anime.id) && (String(i.MediaType || '').toLowerCase() === 'anime'))

      if (existing) {
        // Varsa durumunu güncelle
        const updRes = await fetch('http://localhost:5000/api/library/update-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Email: email, EntryId: existing.Id, Durum: durum })
        })
        const updBody = await updRes.json().catch(()=>null)
        if (!updRes.ok) throw new Error(updBody?.mesaj || 'Güncelleme hatası')
        alert('Anime durumu güncellendi.')
      } else {
        // Yoksa yeni ekle
        const payload = {
          Email: email,
          ExternalId: String(anime.id),
          MediaType: 'anime',
          Baslik: anime.title || anime.name || 'Başlıksız',
          PosterUrl: anime.main_picture?.large || anime.main_picture?.medium || null,
          Durum: durum,
          Metadata: JSON.stringify(anime)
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
      console.error('ensureLibraryEntry error', err)
      alert('İşlem başarısız: ' + (err.message || err))
    }
  }
  // --- /ensureLibraryEntry ---

  // Beğenme fonksiyonu (aynı)
  const handleLike = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { 
      alert('Lütfen giriş yapın.') 
      return 
    }

    try {
      const response = await fetch('http://localhost:5000/api/anime/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          AnimeId: id,
          IsLiked: !isLiked
        })
      })

      if (!response.ok) throw new Error('Beğeni işlemi başarısız')
      
      setIsLiked(!isLiked)
      alert(isLiked ? 'Beğeni kaldırıldı' : 'Anime beğenildi!')
    } catch (err) {
      console.error(err)
      alert('Beğeni işlemi başarısız: ' + (err.message || err))
    }
  }

  // Yorum gönderme fonksiyonu (aynı)
  const handleSubmitComment = async () => {
    const email = localStorage.getItem('userEmail')
    if (!email) { 
      alert('Lütfen giriş yapın.') 
      return 
    }
    if (!comment.trim()) {
      alert('Lütfen bir yorum yazın.')
      return
    }

    try {
      const response = await fetch('http://localhost:5000/api/anime/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          AnimeId: id,
          Comment: comment
        })
      })

      if (!response.ok) throw new Error('Yorum gönderilemedi')
      
      alert('Yorum başarıyla eklendi!')
      setComment('')
      setShowCommentBox(false)

      try {
        const res = await fetch(`http://localhost:5000/api/anime/${id}/comments`)
        if (res.ok) {
          const commentsData = await res.json()
          setComments(Array.isArray(commentsData) ? commentsData : [])
        }
      } catch {}
    } catch (err) {
      console.error(err)
      alert('Yorum gönderme başarısız: ' + (err.message || err))
    }
  }

  // Puan verme (aynı)
  const handleRating = async (rating) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }

    try {
      const response = await fetch('http://localhost:5000/api/anime/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Email: email, AnimeId: id, Rating: rating })
      })
      if (!response.ok) throw new Error('Puanlama başarısız')
      setUserRating(rating)
      alert(`Anime ${rating} yıldız ile puanlandı!`)
    } catch (err) {
      console.error(err)
      alert('Puanlama başarısız: ' + (err.message || err))
    }
  }

  // --- LİSTE MODAL FONKSİYONLARI (Movie ile aynı) ---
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
      if (!res.ok) throw new Error(json?.mesaj || json?.message || text || `HTTP ${res.status}`)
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
    if (!data) { alert('Anime bilgisi yok'); return }

    setAddingToList(true)
    try {
      const payload = {
        Email: email,
        ListId: Number(selectedListId),
        ExternalId: String(data.id),
        MediaType: 'anime',
        Baslik: data.title,
        PosterUrl: data.main_picture?.large || data.main_picture?.medium || null,
        Metadata: JSON.stringify(data)
      }
      const res = await addItemToList(payload)
      const text = await res.text().catch(()=>null)
      let json = null
      try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
      if (!res.ok) throw new Error(json?.mesaj || json?.message || text || `HTTP ${res.status}`)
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

  if (loading) return <div className="container">Anime yükleniyor...</div>
  if (error) return <div className="container">Hata: {error}</div>
  if (!data) return <div className="container">Anime bulunamadı.</div>

  // --- VERİ HAZIRLAMA (MyAnimeList Yapısına Göre) ---
  const studios = data.studios ? data.studios.map(s => s.name).join(', ') : 'Stüdyo Bilinmiyor';
  const genres = data.genres ? data.genres.map(g => g.name).join(', ') : '-';
  const year = data.start_date ? data.start_date.split('-')[0] : '';
  const poster = data.main_picture?.large || data.main_picture?.medium || null
  const score = data.mean ? data.mean : '-'

  // Modal stilleri (aynı inline)
  const overlayStyle = { position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1200 }
  const modalStyle = { background:'#2c2c2c', color:'#fff', padding:20, borderRadius:12, width:520, maxWidth:'calc(100% - 32px)', boxShadow:'0 12px 40px rgba(0,0,0,0.6)' }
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
    <div className="container">
      <button className="backBtn" onClick={() => navigate(-1)}>← Geri</button>

      <div className="content">
        <div className="posterWrap">
          {poster ? (
            <img src={poster} alt={data.title} className="poster" />
          ) : (
            <div className="noPoster">Kapak Yok</div>
          )}
        </div>

        <div className="info">
          <h1 className="title">{data.title} {year ? `(${year})` : ''}</h1>
          {data.alternative_titles?.ja && <p className="tagline">{data.alternative_titles.ja}</p>}
          <p className="overview">{data.synopsis}</p>

          <div className="meta">
            <div><strong>Stüdyo:</strong> {studios}</div>
            <div><strong>Türler:</strong> {genres}</div>
            <div><strong>Bölüm Sayısı:</strong> {data.num_episodes ? `${data.num_episodes} Bölüm` : '?'}</div>
            <div><strong>Durum:</strong> {data.status ? data.status.replace(/_/g, ' ') : '-'}</div>
            <div><strong>Puan:</strong> {score} / 10</div>
          </div>

          <div className="libraryButtons">
            <button className="primaryBtn" onClick={() => ensureLibraryEntry(1)}>İzledim</button>
            <button className="secondaryBtn" onClick={() => ensureLibraryEntry(2)}>İzleyeceğim</button>
            <button className="secondaryBtn" onClick={openListModal}>Listeye Ekle</button>
          </div>

          {/* Beğenme, Yorum ve Puan Verme Butonları */}
          <div className="interactionSection">
            {/* Beğenme Butonu */}
            <button 
              className="likeButton" 
              onClick={handleLike}
              title={isLiked ? 'Beğeniyi Kaldır' : 'Beğen'}
            >
              <svg 
                className="likeIcon" 
                viewBox="0 0 24 24" 
                fill={isLiked ? '#ff3b30' : 'none'}
                stroke={isLiked ? '#ff3b30' : '#fff'}
                strokeWidth="2"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              {isLiked ? 'Beğenildi' : 'Beğen'}
            </button>

            {/* Yorum Butonu */}
            <button 
              className="commentButton" 
              onClick={() => setShowCommentBox(!showCommentBox)}
              title="Yorum Yap"
            >
              <svg 
                className="commentIcon" 
                viewBox="0 0 24 24" 
                fill="none"
                stroke="#fff"
                strokeWidth="2"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              Yorum Yap
            </button>

            {/* Puan Verme */}
            <div className="ratingSection">
              <span className="ratingLabel">Puanla:</span>
              <div className="stars">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
                  <svg
                    key={star}
                    className="starIcon"
                    viewBox="0 0 24 24"
                    fill={star <= (hoveredStar || userRating) ? '#ffd700' : 'none'}
                    stroke="#ffd700"
                    strokeWidth="2"
                    onClick={() => handleRating(star)}
                    onMouseEnter={() => setHoveredStar(star)}
                    onMouseLeave={() => setHoveredStar(0)}
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                ))}
              </div>
              {userRating > 0 && (
                <span className="ratingValue">({userRating}/10)</span>
              )}
            </div>
          </div>

          {/* Yorum Kutusu */}
          {showCommentBox && (
            <div className="commentBox">
              <textarea
                className="commentTextarea"
                placeholder="Yorumunuzu yazın..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows="4"
              />
              <div className="commentActions">
                <button className="submitCommentBtn" onClick={handleSubmitComment}>
                  Gönder
                </button>
                <button 
                  className="cancelCommentBtn" 
                  onClick={() => {
                    setShowCommentBox(false)
                    setComment('')
                  }}
                >
                  İptal
                </button>
              </div>
            </div>
          )}

          {/* Yorumlar Bölümü */}
          {comments.length > 0 && (
            <div className="commentsSection">
              <h3 className="commentsTitle">Yorumlar ({comments.length})</h3>
              <div className="commentsList">
                {comments.map((c, index) => (
                  <div key={index} className="commentItem">
                    <div className="commentHeader">
                      <span className="commentAuthor">{c.userName}</span>
                      <span className="commentDate">
                        {new Date(c.createdAt).toLocaleDateString('tr-TR', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="commentText">{c.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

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
                        <button
                          key={lid || `list-${idx}`}
                          type="button"
                          onClick={() => setSelectedListId(lid)}
                          style={listButtonStyle(active)}
                        >
                          {name}
                        </button>
                      )
                    })}
                  </div>
                )}
              </>
            )}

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

export default AnimeDetail