import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import './AnimeDetail.css'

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

  // Beğenme fonksiyonu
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

  // Yorum gönderme fonksiyonu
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

      // Yorumları yeniden yükle
      try {
        const res = await fetch(`http://localhost:5000/api/anime/${id}/comments`)
        if (res.ok) {
          const commentsData = await res.json()
          setComments(Array.isArray(commentsData) ? commentsData : [])
        }
      } catch (err) {
        console.error('Yorumlar yüklenemedi:', err)
      }
    } catch (err) {
      console.error(err)
      alert('Yorum gönderme başarısız: ' + (err.message || err))
    }
  }

  // Puan verme fonksiyonu
  const handleRating = async (rating) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { 
      alert('Lütfen giriş yapın.') 
      return 
    }

    try {
      const response = await fetch('http://localhost:5000/api/anime/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          AnimeId: id,
          Rating: rating
        })
      })

      if (!response.ok) throw new Error('Puanlama başarısız')
      
      setUserRating(rating)
      alert(`Anime ${rating} yıldız ile puanlandı!`)
    } catch (err) {
      console.error(err)
      alert('Puanlama başarısız: ' + (err.message || err))
    }
  }

  const ensureLibraryEntry = async (durum) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!data) { alert('Anime bilgisi eksik'); return }

    try {
      // 1) Mevcut kütüphaneyi çekip bu anime var mı bakalım
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı')
      const listJson = await listRes.json()
      const items = listJson.kutuphane || []
      
      // Anime kontrolü (ExternalId ve MediaType=anime)
      // Not: String(data.id) yapıyoruz çünkü MAL ID'si sayı gelir, DB string bekler
      const existing = items.find(i => i.ExternalId === String(data.id) && (i.MediaType === 'anime' || i.MediaType === 'Anime'))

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
          ExternalId: String(data.id), // ID'yi stringe çevirerek gönderiyoruz
          MediaType: 'anime', // ÖNEMLİ: Türü anime yapıyoruz
          Baslik: data.title,
          // MyAnimeList resim yapısı:
          PosterUrl: data.main_picture?.large || data.main_picture?.medium || null,
          Durum: durum,
          Metadata: JSON.stringify(data) // JSON string olarak gönder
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

  if (loading) return <div className="container">Anime yükleniyor...</div>
  if (error) return <div className="container">Hata: {error}</div>
  if (!data) return <div className="container">Anime bulunamadı.</div>

  // --- VERİ HAZIRLAMA (MyAnimeList Yapısına Göre) ---
  
  // Stüdyolar
  const studios = data.studios ? data.studios.map(s => s.name).join(', ') : 'Stüdyo Bilinmiyor';
  
  // Türler
  const genres = data.genres ? data.genres.map(g => g.name).join(', ') : '-';
  
  // Tarih (Sadece yıl)
  const year = data.start_date ? data.start_date.split('-')[0] : '';
  
  // Resim
  const poster = data.main_picture?.large || data.main_picture?.medium || null;

  // Puan (Mean)
  const score = data.mean ? data.mean : '-';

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
          
          {/* Alternatif başlık varsa göster (Japonca vb.) */}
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
            {/* Anime için Durum Kodları: 5=İzledim, 6=İzleyeceğim (Database enum'una göre ayarlayabilirsin) */}
            <button className="primaryBtn" onClick={() => ensureLibraryEntry(1)}>İzledim</button>
            <button className="secondaryBtn" onClick={() => ensureLibraryEntry(2)}>İzleyeceğim</button>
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
                {[1, 2, 3, 4, 5].map((star) => (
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
                <span className="ratingValue">({userRating}/5)</span>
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
    </div>
  )
}

export default AnimeDetail