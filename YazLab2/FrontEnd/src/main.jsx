import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css' // global index stilleri
import './Login-Register/App.css' // App.css'i global olarak yükle (gradient burada)
import { BrowserRouter } from 'react-router-dom'

ReactDOM.createRoot(document.getElementById('root')).render(
  // BrowserRouter'ı buraya koyuyoruz ki tüm uygulama yönlendirmeyi kullanabilsin
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)