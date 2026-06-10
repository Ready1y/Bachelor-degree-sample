import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import './ArtistDetailPage.css';

function formatDuration(ms) {
  if (!ms) return '';
  const min = Math.floor(ms / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function ArtistDetailPage() {
  const { id } = useParams();
  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getArtist(id)
      .then(setArtist)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="detail-page">
        <p>Loading artist...</p>
      </div>
    );
  }

  if (error || !artist) {
    return (
      <div className="detail-page">
        <Link to="/" className="back-link">← Back to map</Link>
        <p className="detail-error">{error || 'Artist not found'}</p>
      </div>
    );
  }

  const coverImage =
    artist.image_url || artist.releases?.find((r) => r.cover_url)?.cover_url;

  return (
    <div className="detail-page">
      <Link to="/" className="back-link">← Back to map</Link>

      <header className="detail-hero">
        {coverImage ? (
          <img src={coverImage} alt={artist.name} className="detail-hero-img" />
        ) : (
          <div className="detail-hero-img detail-hero-placeholder">♪</div>
        )}
        <div className="detail-hero-text">
          <h1>{artist.name}</h1>
          {artist.disambiguation && (
            <p className="detail-disambiguation">{artist.disambiguation}</p>
          )}
          <p className="detail-type">
            {artist.artist_type || 'Artist'}
            {artist.country_name && ` · ${artist.country_name}`}
          </p>
          {artist.genres?.length > 0 && (
            <div className="genre-tags">
              {artist.genres.map((g) => (
                <span key={g} className="genre-tag">{g}</span>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="detail-grid">
        <div className="detail-card">
          <h2>Active years</h2>
          <p>
            {artist.formed_year || '?'}
            {artist.disbanded_year
              ? ` – ${artist.disbanded_year}`
              : artist.formed_year
                ? ' – present'
                : ''}
          </p>
        </div>

        {artist.mb_score > 0 && (
          <div className="detail-card">
            <h2>Popularity score</h2>
            <p>{artist.mb_score}</p>
          </div>
        )}

        {artist.mbid && (
          <div className="detail-card detail-card-wide">
            <h2>Data source</h2>
            <a
              href={`https://musicbrainz.org/artist/${artist.mbid}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              View on MusicBrainz
            </a>
          </div>
        )}
      </section>

      {artist.releases?.length > 0 && (
        <section className="detail-section">
          <h2>Albums & releases</h2>
          <div className="albums-grid">
            {artist.releases.map((album) => (
              <div key={album.id} className="album-card">
                {album.cover_url ? (
                  <img src={album.cover_url} alt={album.title} className="album-cover" />
                ) : (
                  <div className="album-cover album-cover-placeholder">♪</div>
                )}
                <div className="album-info">
                  <span className="album-title">{album.title}</span>
                  <span className="album-meta">
                    {album.release_type}
                    {album.release_date && ` · ${album.release_date}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {artist.recordings?.length > 0 && (
        <section className="detail-section">
          <h2>Songs & recordings</h2>
          <ol className="recordings-list">
            {artist.recordings.map((rec) => (
              <li key={rec.id}>
                <span className="recording-title">{rec.title}</span>
                {rec.length_ms && (
                  <span className="recording-duration">{formatDuration(rec.length_ms)}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export default ArtistDetailPage;
