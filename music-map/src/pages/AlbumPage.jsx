import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import './AlbumPage.css';

function formatDuration(ms) {
  if (!ms) return '—';
  const min = Math.floor(ms / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function AlbumPage() {
  const { id } = useParams();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getAlbum(id)
      .then(setAlbum)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="album-page">
        <p>Loading album...</p>
      </div>
    );
  }

  if (error || !album) {
    return (
      <div className="album-page">
        <Link to="/" className="back-link">← Back to map</Link>
        <p className="album-error">{error || 'Album not found'}</p>
      </div>
    );
  }

  const totalMs = album.tracks.reduce((sum, t) => sum + (t.length_ms || 0), 0);
  const totalMin = Math.round(totalMs / 60000);

  return (
    <div className="album-page">
      <Link to={`/artists/${album.artist_id}`} className="back-link">
        ← Back to {album.artist_name}
      </Link>

      <header className="album-hero">
        {album.cover_url?.startsWith('http') ? (
          <img src={album.cover_url} alt={album.title} className="album-hero-cover" />
        ) : (
          <div className="album-hero-cover album-hero-placeholder">♪</div>
        )}
        <div className="album-hero-text">
          <p className="album-hero-type">{album.release_type || 'Album'}</p>
          <h1>{album.title}</h1>
          <p className="album-hero-meta">
            <Link to={`/artists/${album.artist_id}`} className="album-artist-link">
              {album.artist_name}
            </Link>
            {album.release_date && ` · ${album.release_date.slice(0, 10)}`}
            {album.tracks.length > 0 && ` · ${album.tracks.length} tracks`}
            {totalMin > 0 && ` · ${totalMin} min`}
          </p>
        </div>
      </header>

      {album.tracks.length === 0 ? (
        <p className="album-muted">
          No tracklist available for this album yet.
        </p>
      ) : (
        <ol className="album-tracklist">
          {album.tracks.map((track) => (
            <li key={track.id} className="album-track">
              <span className="album-track-num">
                {track.track_position ?? '·'}
              </span>
              <span className="album-track-title">{track.title}</span>
              <span className="album-track-length">
                {formatDuration(track.length_ms)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default AlbumPage;
