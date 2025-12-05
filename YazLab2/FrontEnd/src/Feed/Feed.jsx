import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Feed.module.css';

function Feed() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const email = localStorage.getItem('userEmail');

  // Kullanıcı ID'sini al
  useEffect(() => {
    const fetchUserId = async () => {
      if (!email) return;
      try {
        const res = await fetch(`http://localhost:5000/api/auth/profile?email=${encodeURIComponent(email)}`);
        if (res.ok) {
          const data = await res.json();
          const user = data.kullanici || data;
          setUserId(user.Id || user.id);
        }
      } catch (err) {
        console.error('User ID fetch error:', err);
      }
    };
    fetchUserId();
  }, [email]);

  // Aktiviteleri çek
  useEffect(() => {
    const fetchActivities = async () => {
      if (!userId) return;
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:5000/api/Activities/recent-activities/${userId}`);
        if (res.ok) {
          const data = await res.json();
          setActivities(data.activities || []);
        }
      } catch (err) {
        console.error('Activities fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchActivities();
  }, [userId]);

  const handleReaction = async (activity, reactionType) => {
    try {
      const payload = {
        Email: email,
        ContentType: activity.contentType || activity.mediaType,
        ContentId: activity.contentId || activity.mediaId,
        ReactionType: reactionType
      };

      const res = await fetch('http://localhost:5000/api/movies/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        alert(`${reactionType} eklendi!`);
      }
    } catch (err) {
      console.error('Reaction error:', err);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);

    if (hours < 1) return 'Az önce';
    if (hours < 24) return `${hours} saat önce`;
    if (days < 7) return `${days} gün önce`;
    return date.toLocaleDateString('tr-TR');
  };

  const navigateToContent = (activity) => {
    const type = activity.contentType || activity.mediaType;
    const id = activity.contentId || activity.mediaId;
    
    if (type === 'movie') navigate(`/movie/${id}`);
    else if (type === 'book') navigate(`/book/${id}`);
    else if (type === 'anime') navigate(`/anime/${id}`);
  };

  if (loading) {
    return (
      <div className={styles.feedContainer}>
        <div className={styles.loadingSpinner}>Yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className={styles.feedContainer}>
      <h2 className={styles.feedTitle}>Aktivite Akışı</h2>
      
      {activities.length === 0 ? (
        <div className={styles.emptyState}>
          <p>Henüz aktivite yok. Takip ettiğiniz kişilerin aktiviteleri burada görünecek.</p>
        </div>
      ) : (
        <div className={styles.activityList}>
          {activities.map((activity, index) => (
            <div key={index} className={styles.activityCard}>
              <div className={styles.activityHeader}>
                <div className={styles.userInfo}>
                  <div className={styles.userAvatar}>
                    {(activity.userName || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className={styles.userName}>{activity.userName || activity.userFullName || 'Kullanıcı'}</div>
                    <div className={styles.activityTime}>{formatDate(activity.createdAt)}</div>
                  </div>
                </div>
              </div>

              <div className={styles.activityContent}>
                {activity.activityType === 'reaction' && (
                  <div className={styles.activityText}>
                    <span className={styles.actionIcon}>👍</span>
                    <span>bir içeriği beğendi</span>
                  </div>
                )}
                
                {activity.activityType === 'comment' && (
                  <div className={styles.activityText}>
                    <span className={styles.actionIcon}>💬</span>
                    <span>yorum yaptı:</span>
                    <div className={styles.commentText}>{activity.comment}</div>
                  </div>
                )}
                
                {activity.activityType === 'rating' && (
                  <div className={styles.activityText}>
                    <span className={styles.actionIcon}>⭐</span>
                    <span>{activity.rating} puan verdi</span>
                  </div>
                )}

                <div className={styles.contentInfo} onClick={() => navigateToContent(activity)}>
                  <span className={styles.contentType}>
                    {(activity.contentType || activity.mediaType) === 'movie' && '🎬 Film'}
                    {(activity.contentType || activity.mediaType) === 'book' && '📚 Kitap'}
                    {(activity.contentType || activity.mediaType) === 'anime' && '🎌 Anime'}
                  </span>
                  <span className={styles.contentId}>ID: {activity.contentId || activity.mediaId}</span>
                </div>
              </div>

              <div className={styles.activityActions}>
                <button 
                  className={styles.reactionBtn}
                  onClick={() => handleReaction(activity, 'like')}
                  title="Beğen"
                >
                  👍 Beğen
                </button>
                <button 
                  className={styles.reactionBtn}
                  onClick={() => handleReaction(activity, 'love')}
                  title="Sevdim"
                >
                  ❤️ Sevdim
                </button>
                <button 
                  className={styles.reactionBtn}
                  onClick={() => handleReaction(activity, 'funny')}
                  title="Komik"
                >
                  😂 Komik
                </button>
                <button 
                  className={styles.reactionBtn}
                  onClick={() => handleReaction(activity, 'sad')}
                  title="Üzücü"
                >
                  😢 Üzücü
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Feed;
