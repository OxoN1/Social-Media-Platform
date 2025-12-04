import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import './bookDetail.css'

function BookDetail() {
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
        // Kitap detayını getir
        const detailRes = await fetch(`http://localhost:5000/api/books/detail/${id}`)
        if (!detailRes.ok) throw new Error('Kitap detayı alınamadı')
        const detailJson = await detailRes.json()
        setData(detailJson)

        // Kullanıcı durumunu getir
        const email = localStorage.getItem('userEmail')
        if (email) {
          try {
            const statusRes = await fetch(`http://localhost:5000/api/books/${id}/user-status?email=${encodeURIComponent(email)}`)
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
          const commentsRes = await fetch(`http://localhost:5000/api/books/${id}/comments`)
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
      const response = await fetch('http://localhost:5000/api/books/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          BookId: id,
          IsLiked: !isLiked
        })
      })

      if (!response.ok) throw new Error('Beğeni işlemi başarısız')
      
      setIsLiked(!isLiked)
      alert(isLiked ? 'Beğeni kaldırıldı' : 'Kitap beğenildi!')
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
      const response = await fetch('http://localhost:5000/api/books/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          BookId: id,
          Comment: comment
        })
      })

      if (!response.ok) throw new Error('Yorum gönderilemedi')
      
      alert('Yorum başarıyla eklendi!')
      setComment('')
      setShowCommentBox(false)

      // Yorumları yeniden yükle
      try {
        const res = await fetch(`http://localhost:5000/api/books/${id}/comments`)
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
      const response = await fetch('http://localhost:5000/api/books/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          BookId: id,
          Rating: rating
        })
      })

      if (!response.ok) throw new Error('Puanlama başarısız')
      
      setUserRating(rating)
      alert(`Kitap ${rating} yıldız ile puanlandı!`)
    } catch (err) {
      console.error(err)
      alert('Puanlama başarısız: ' + (err.message || err))
    }
  }

  const ensureLibraryEntry = async (durum) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!data || !data.volumeInfo) { alert('Kitap bilgisi eksik'); return }

    try {
      // 1) Mevcut kütüphaneyi çekip bu kitap var mı bakalım
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı')
      const listJson = await listRes.json()
      const items = listJson.kutuphane || []
      
      // Kitap kontrolü (ExternalId ve MediaType=book)
      const existing = items.find(i => i.ExternalId === data.id && (i.MediaType === 'book' || i.MediaType === 'Book'))

      if (existing) {
        // Varsa durumunu güncelle (Örn: Okuyacağımdan -> Okuduma)
        const updRes = await fetch('http://localhost:5000/api/library/update-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Email: email, EntryId: existing.Id, Durum: durum })
        })
        const updBody = await updRes.json().catch(()=>null)
        if (!updRes.ok) throw new Error(updBody?.mesaj || 'Güncelleme hatası')
        alert('Kitap durumu güncellendi.')
      } else {
        // Yoksa yeni ekle
        const info = data.volumeInfo;
        const payload = {
          Email: email,
          ExternalId: data.id, // Google Books ID'si string olarak kalacak
          MediaType: 'book', // ÖNEMLİ: Türü kitap yapıyoruz
          Baslik: info.title,
          // Google Books resim yapısı farklıdır:
          PosterUrl: info.imageLinks?.thumbnail || null,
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

  if (loading) return <div className="container">Kitap yükleniyor...</div>
  if (error) return <div className="container">Hata: {error}</div>
  if (!data || !data.volumeInfo) return <div className="container">Kitap bulunamadı.</div>

  // --- VERİ HAZIRLAMA (Google Books Yapısına Göre) ---
  const info = data.volumeInfo;
  
  // Yazarlar (Liste gelir)
  const authors = info.authors ? info.authors.join(', ') : 'Yazar Bilinmiyor';
  
  // Kategoriler / Türler
  const categories = info.categories ? info.categories.join(', ') : '-';
  
  // Tarih (Sadece yıl)
  const year = info.publishedDate ? info.publishedDate.split('-')[0] : '';
  
  // Resim
  const poster = info.imageLinks?.thumbnail 
    ? info.imageLinks.thumbnail.replace('http:', 'https:') // Güvenlik için https yapalım
    : null;

  // Açıklama (Google bazen HTML etiketli gönderir, basit temizlik yapalım)
  const description = info.description ? info.description.replace(/<[^>]+>/g, '') : 'Açıklama yok.';

  return (
    <div className="container">
      <button className="backBtn" onClick={() => navigate(-1)}>← Geri</button>

      <div className="content">
        <div className="posterWrap">
          {poster ? (
            <img src={poster} alt={info.title} className="poster" />
          ) : (
            <div className="noPoster">Kapak Yok</div>
          )}
        </div>

        <div className="info">
          <h1 className="title">{info.title} {year ? `(${year})` : ''}</h1>
          {info.subtitle && <p className="tagline">{info.subtitle}</p>}
          
          <p className="overview">{description}</p>

          <div className="meta">
            <div><strong>Yazar:</strong> {authors}</div>
            <div><strong>Yayınevi:</strong> {info.publisher || '-'}</div>
            <div><strong>Türler:</strong> {categories}</div>
            <div><strong>Sayfa Sayısı:</strong> {info.pageCount ? `${info.pageCount} sayfa` : '-'}</div>
            <div><strong>Puan:</strong> {info.averageRating ?? '-'}</div>
          </div>

          <div className="libraryButtons">
            <button className="primaryBtn" onClick={() => ensureLibraryEntry(3)}>Okudum</button>
            <button className="secondaryBtn" onClick={() => ensureLibraryEntry(4)}>Okuyacağım</button>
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

export default BookDetail