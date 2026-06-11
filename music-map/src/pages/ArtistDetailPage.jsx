import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { normalizeGenres } from '../utils/normalizeGenres';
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
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getArtist(id), api.getArtistTours(id).catch(() => [])])
      .then(([artistData, toursData]) => {
        setArtist(artistData);
        setTours(toursData || []);
      })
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

  const tags = normalizeGenres(artist.genres);
  const coverImage =
    (artist.image_url?.startsWith('http') ? artist.image_url : null) ||
    artist.releases?.find((r) => r.cover_url?.startsWith('http'))?.cover_url;

  return (
    <div className="detail-page">
      <div className="detail-topbar">
        <Link to="/" className="back-link">← Back to map</Link>
        <Link to={`/artists/${artist.id}/edit`} className="edit-link">
          ✎ Edit band
        </Link>
      </div>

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
          {tags.length > 0 && (
            <div className="genre-tags">
              {tags.map((g) => (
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
              <Link key={album.id} to={`/albums/${album.id}`} className="album-card">
                {album.cover_url ? (
                  <img src={album.cover_url} alt={album.title} className="album-cover" />
                ) : (
                  <div className="album-cover album-cover-placeholder">♪</div>
                )}
                <div className="album-info">
                  <span className="album-title">{album.title}</span>
                  <span className="album-meta">
                    {album.release_type}
                    {album.release_date && ` · ${String(album.release_date).slice(0, 10)}`}
                    {album.track_count > 0 && ` · ${album.track_count} tracks`}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {tours.length > 0 && (
        <section className="detail-section">
          <h2>Concert tours</h2>
          <Link to={`/?tour=${artist.id}`} className="tour-map-link">
            Show tour route on the map →
          </Link>
          {tours.map((tour) => (
            <div key={tour.id} className="tour-card">
              <div className="tour-card-head">
                <h3>{tour.tour_name} {tour.tour_year && `(${tour.tour_year})`}</h3>
                <Link to={`/tours/${tour.id}/edit`} className="edit-link edit-link-small">
                  ✎ Edit
                </Link>
              </div>
              {tour.description && <p className="tour-desc">{tour.description}</p>}
              <p className="tour-source">Source: {tour.source}</p>
              {tour.stops?.length > 0 && (
                <ol className="tour-stops-list">
                  {tour.stops.map((stop) => (
                    <li key={stop.id}>
                      <strong>{stop.city}</strong>
                      {stop.venue && ` — ${stop.venue}`}
                      {stop.date && ` (${stop.date})`}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </section>
      )}

      {artist.recordings?.length > 0 && (
        <section className="detail-section">
          <h2>Songs</h2>
          {(() => {
            const byRelease = new Map();
            const other = [];
            for (const rec of artist.recordings) {
              if (rec.release_id) {
                if (!byRelease.has(rec.release_id)) byRelease.set(rec.release_id, []);
                byRelease.get(rec.release_id).push(rec);
              } else {
                other.push(rec);
              }
            }
            const groups = (artist.releases || [])
              .filter((r) => byRelease.has(r.id))
              .map((r) => ({ release: r, tracks: byRelease.get(r.id) }));

            return (
              <>
                {groups.map(({ release, tracks }) => (
                  <div key={release.id} className="song-group">
                    <Link to={`/albums/${release.id}`} className="song-group-title">
                      {release.title}
                      {release.release_date &&
                        ` (${String(release.release_date).slice(0, 4)})`}
                    </Link>
                    <ol className="recordings-list">
                      {tracks.map((rec) => (
                        <li key={rec.id}>
                          <span className="recording-title">{rec.title}</span>
                          {rec.length_ms && (
                            <span className="recording-duration">
                              {formatDuration(rec.length_ms)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
                {other.length > 0 && (
                  <div className="song-group">
                    {groups.length > 0 && (
                      <span className="song-group-title song-group-other">
                        Other recordings
                      </span>
                    )}
                    <ol className="recordings-list">
                      {other.map((rec) => (
                        <li key={rec.id}>
                          <span className="recording-title">{rec.title}</span>
                          {rec.length_ms && (
                            <span className="recording-duration">
                              {formatDuration(rec.length_ms)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}
    </div>
  );
}

export default ArtistDetailPage;
