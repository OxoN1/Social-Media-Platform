import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import './bookDetail.css'

function BookDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true)
      try {
        // C# Backend'indeki Kitap Detay Endpoint'i
        const res = await fetch(`http://localhost:5000/api/books/detail/${id}`)
        if (!res.ok) throw new Error('Kitap detayı alınamadı')
        
        const json = await res.json()
        setData(json) // Google Books direkt objeyi döner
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
        </div>
      </div>
    </div>
  )
}

export default BookDetail