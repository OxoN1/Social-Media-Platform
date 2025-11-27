import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styles from './MovieDetail.module.css'

function MovieDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true)
      try {
        const res = await fetch(`http://localhost:5000/api/movies/detay/${id}`)
        if (!res.ok) throw new Error('Detay alınamadı')
        const json = await res.json()
        setData(json)
      } catch (err) {
        console.error(err)
        setError(err.message || 'Hata')
      } finally {
        setLoading(false)
      }
    }
    fetchDetail()
  }, [id])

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
        </div>
      </div>
    </div>
  )
}

export default MovieDetail