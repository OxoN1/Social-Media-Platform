import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import './AnimeDetail.css'

function AnimeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true)
      try {
        // C# Backend'indeki Anime Detay Endpoint'i
        const res = await fetch(`http://localhost:5000/api/anime/detail/${id}`)
        if (!res.ok) throw new Error('Anime detayı alınamadı')
        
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
        </div>
      </div>
    </div>
  )
}

export default AnimeDetail