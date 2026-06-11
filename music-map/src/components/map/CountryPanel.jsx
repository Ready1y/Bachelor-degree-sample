import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { normalizeGenres } from '../../utils/normalizeGenres';
import './CountryPanel.css';

function CountryPanel({ country, genre, onClose }) {
  const [artists, setArtists] = useState([]);
  const [topGenres, setTopGenres] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!country?.iso_alpha2) return;

    setLoading(true);
    Promise.all([
      api.searchArtists({
        country: country.iso_alpha2,
        genre: genre || undefined,
        limit: 6,
        sort: 'popular',
      }),
      api.getCountry(country.iso_alpha2).catch(() => null),
    ])
      .then(([artistsData, countryData]) => {
        setArtists(artistsData.artists || []);
        setTopGenres(countryData?.top_genres || []);
      })
      .catch((err) => {
        console.error('Country panel load failed:', err);
        setArtists([]);
      })
      .finally(() => setLoading(false));
  }, [country?.iso_alpha2, genre]);

  if (!country) return null;

  return (
    <div className="country-panel">
      <button type="button" className="country-panel-close" onClick={onClose} aria-label="Close">
        ×
      </button>

      <header className="country-panel-header">
        <h2>{country.name}</h2>
        <span className="country-panel-count">
          {country.artist_count ?? artists.length} artists
        </span>
      </header>

      {topGenres.length > 0 && (
        <div className="country-panel-genres">
          {topGenres.slice(0, 4).map((g) => (
            <span key={g.name} className="genre-chip">
              {g.name}
            </span>
          ))}
        </div>
      )}

      <h3 className="country-panel-subtitle">Top artists</h3>

      {loading && <p className="country-panel-muted">Loading...</p>}

      {!loading && artists.length === 0 && (
        <p className="country-panel-muted">
          {genre ? `No ${genre} artists in this country.` : 'No artists for this country.'}
        </p>
      )}

      <ul className="country-panel-artists">
        {artists.map((artist) => {
          const tags = normalizeGenres(artist.genres);
          return (
            <li key={artist.id}>
              <Link to={`/artists/${artist.id}`} className="country-panel-artist">
                {artist.image_url && artist.image_url.startsWith('http') ? (
                  <img src={artist.image_url} alt="" className="artist-thumb" />
                ) : (
                  <div className="artist-thumb artist-thumb-placeholder">♪</div>
                )}
                <div className="artist-thumb-info">
                  <span className="artist-thumb-name">{artist.name}</span>
                  {tags.length > 0 && (
                    <span className="artist-thumb-genres">
                      {tags.slice(0, 2).join(' · ')}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {country.iso_alpha2 && (
        <Link
          to="/"
          className="country-panel-more"
          onClick={() => {}}
        >
          View all in sidebar →
        </Link>
      )}
    </div>
  );
}

export default CountryPanel;
