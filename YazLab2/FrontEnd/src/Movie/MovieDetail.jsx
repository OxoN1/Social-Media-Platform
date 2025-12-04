import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styles from './MovieDetail.module.css'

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

        // Kullanıcı durumunu getir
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

        // Yorumları getir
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
    if (!email) { 
      alert('Lütfen giriş yapın.') 
      return 
    }

    try {
      // TODO: Backend'e beğeni isteği gönder
      const response = await fetch('http://localhost:5000/api/movies/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          MovieId: id,
          IsLiked: !isLiked
        })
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
    if (!email) { 
      alert('Lütfen giriş yapın.') 
      return 
    }
    if (!comment.trim()) {
      alert('Lütfen bir yorum yazın.')
      return
    }

    try {
      // TODO: Backend'e yorum isteği gönder
      const response = await fetch('http://localhost:5000/api/movies/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          MovieId: id,
          Comment: comment
        })
      })

      if (!response.ok) throw new Error('Yorum gönderilemedi')
      
      alert('Yorum başarıyla eklendi!')
      setComment('')
      setShowCommentBox(false)

      // Yorumları yeniden yükle
      try {
        const res = await fetch(`http://localhost:5000/api/movies/${id}/comments`)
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
      // TODO: Backend'e puan isteği gönder
      const response = await fetch('http://localhost:5000/api/movies/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Email: email,
          MovieId: id,
          Rating: rating
        })
      })

      if (!response.ok) throw new Error('Puanlama başarısız')
      
      setUserRating(rating)
      alert(`Film ${rating} yıldız ile puanlandı!`)
    } catch (err) {
      console.error(err)
      alert('Puanlama başarısız: ' + (err.message || err))
    }
  }

  const ensureLibraryEntry = async (durum) => {
    const email = localStorage.getItem('userEmail')
    if (!email) { alert('Lütfen giriş yapın.'); return }
    if (!data || !data.movie) { alert('Film bilgisi yok'); return }

    try {
      // 1) mevcut kayıt var mı kontrol et
      const listRes = await fetch(`http://localhost:5000/api/library/list?email=${encodeURIComponent(email)}`)
      if (!listRes.ok) throw new Error('Kütüphane alınamadı')
      const listJson = await listRes.json()
      const items = listJson.kutuphane || []
      const movie = data.movie
      const existing = items.find(i => i.ExternalId && Number(i.ExternalId) === Number(movie.id) && (i.MediaType === 'movie' || i.MediaType === 'Movie'))

      if (existing) {
        // update status
        const updRes = await fetch('http://localhost:5000/api/library/update-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Email: email, EntryId: existing.Id, Durum: durum })
        })
        const updBody = await updRes.json().catch(()=>null)
        if (!updRes.ok) throw new Error(updBody?.mesaj || 'Güncelleme hatası')
        alert('Kütüphane güncellendi.')
      } else {
        // add new
        const payload = {
          Email: email,
          ExternalId: movie.id,
          MediaType: 'movie',
          Baslik: movie.title,
          PosterUrl: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
          Durum: durum,
          Metadata: movie // gönderirken JSON.stringify otomatik değil; fetch ile otomatik olacak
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
          </div>

          {/* Beğenme, Yorum ve Puan Verme Butonları */}
          <div className={styles.interactionSection}>
            {/* Beğenme Butonu */}
            <button 
              className={styles.likeButton} 
              onClick={handleLike}
              title={isLiked ? 'Beğeniyi Kaldır' : 'Beğen'}
            >
              <svg 
                className={styles.likeIcon} 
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
              className={styles.commentButton} 
              onClick={() => setShowCommentBox(!showCommentBox)}
              title="Yorum Yap"
            >
              <svg 
                className={styles.commentIcon} 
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
            <div className={styles.ratingSection}>
              <span className={styles.ratingLabel}>Puanla:</span>
              <div className={styles.stars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg
                    key={star}
                    className={styles.starIcon}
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
                <span className={styles.ratingValue}>({userRating}/5)</span>
              )}
            </div>
          </div>

          {/* Yorum Kutusu */}
          {showCommentBox && (
            <div className={styles.commentBox}>
              <textarea
                className={styles.commentTextarea}
                placeholder="Yorumunuzu yazın..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows="4"
              />
              <div className={styles.commentActions}>
                <button className={styles.submitCommentBtn} onClick={handleSubmitComment}>
                  Gönder
                </button>
                <button 
                  className={styles.cancelCommentBtn} 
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
            <div className={styles.commentsSection}>
              <h3 className={styles.commentsTitle}>Yorumlar ({comments.length})</h3>
              <div className={styles.commentsList}>
                {comments.map((c, index) => (
                  <div key={index} className={styles.commentItem}>
                    <div className={styles.commentHeader}>
                      <span className={styles.commentAuthor}>{c.userName}</span>
                      <span className={styles.commentDate}>
                        {new Date(c.createdAt).toLocaleDateString('tr-TR', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className={styles.commentText}>{c.comment}</p>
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

export default MovieDetail