import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css' // Eğer genel bir CSS dosyan varsa (yoksa bu satırı silebilirsin)
import { BrowserRouter } from 'react-router-dom'

ReactDOM.createRoot(document.getElementById('root')).render(
  // BrowserRouter'ı buraya koyuyoruz ki tüm uygulama yönlendirmeyi kullanabilsin
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)