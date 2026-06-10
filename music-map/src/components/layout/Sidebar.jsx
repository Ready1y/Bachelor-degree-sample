import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import './Sidebar.css';

function Sidebar({
  selectedCountry,
  onCountrySelect,
  genre,
  onGenreChange,
  bboxArtists,
  bboxLabel,
  onClearBbox,
}) {
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [sort, setSort] = useState('popular');
  const [artists, setArtists] = useState([]);
  const [countries, setCountries] = useState([]);
  const [genres, setGenres] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.getStats(), api.getCountries(), api.getGenres()])
      .then(([statsData, countriesData, genresData]) => {
        setStats(statsData);
        setCountries(countriesData);
        setGenres(genresData);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedCountry?.iso_alpha2) {
      setCountryFilter(selectedCountry.iso_alpha2);
    }
  }, [selectedCountry?.iso_alpha2]);

  useEffect(() => {
    if (bboxArtists) {
      setArtists(bboxArtists);
      setLoading(false);
      setError(null);
      return;
    }

    const loadArtists = async () => {
      setLoading(true);
      setError(null);
      try {
        let data;
        const activeCountry = countryFilter || selectedCountry?.iso_alpha2;

        if (query || genre || activeCountry) {
          data = await api.searchArtists({
            q: query || undefined,
            genre: genre || undefined,
            country: activeCountry || undefined,
            sort,
            limit: 40,
          });
        } else {
          data = { artists: [] };
        }
        setArtists(data.artists || []);
      } catch (err) {
        setError(err.message);
        setArtists([]);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(loadArtists, 300);
    return () => clearTimeout(timer);
  }, [selectedCountry, query, genre, countryFilter, sort, bboxArtists]);

  const handleCountryChange = (iso2) => {
    onClearBbox?.();
    setCountryFilter(iso2);
    if (iso2) {
      const c = countries.find((x) => x.iso_alpha2 === iso2);
      if (c) {
        onCountrySelect?.({
          iso_alpha2: c.iso_alpha2,
          name: c.name,
          artist_count: c.artist_count,
        });
      }
    } else {
      onCountrySelect?.(null);
    }
  };

  const clearFilters = () => {
    setQuery('');
    onGenreChange?.('');
    setCountryFilter('');
    setSort('popular');
    onCountrySelect?.(null);
    onClearBbox?.();
  };

  const hasFilters = query || genre || countryFilter || bboxArtists;

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <h1>Music Map</h1>
        <p className="sidebar-subtitle">Geospatial music exploration</p>
        {stats && (
          <div className="sidebar-stats">
            <span>{stats.totals.artists} artists</span>
            <span>{stats.totals.countries} countries</span>
            <span>{stats.totals.genres} genres</span>
          </div>
        )}
      </header>

      <nav className="sidebar-nav">
        <Link to="/stats">Stats & coverage</Link>
        <Link to="/about">About</Link>
      </nav>

      <div className="sidebar-filters">
        <input
          type="search"
          placeholder="Search artists..."
          value={query}
          onChange={(e) => {
            onClearBbox?.();
            setQuery(e.target.value);
          }}
        />

        <select
          value={countryFilter}
          onChange={(e) => handleCountryChange(e.target.value)}
          aria-label="Filter by country"
        >
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c.iso_alpha2} value={c.iso_alpha2}>
              {c.name} ({c.artist_count})
            </option>
          ))}
        </select>

        <select
          value={genre}
          onChange={(e) => {
            onClearBbox?.();
            onGenreChange?.(e.target.value);
          }}
          aria-label="Filter by genre"
        >
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g.name} value={g.name}>
              {g.name} ({g.artist_count})
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort"
          disabled={!!bboxArtists}
        >
          <option value="popular">Sort: Popular</option>
          <option value="name">Sort: A–Z</option>
        </select>

        {hasFilters && (
          <button type="button" className="clear-filters-btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {genre && !bboxArtists && (
        <div className="filter-active-banner genre-banner">
          Map filtered: <strong>{genre}</strong>
        </div>
      )}

      {bboxLabel && (
        <div className="filter-active-banner bbox-banner">
          {bboxLabel}
          <button type="button" onClick={onClearBbox}>×</button>
        </div>
      )}

      {selectedCountry && !bboxArtists && (
        <div className="selected-country-badge">
          <strong>{selectedCountry.name}</strong>
          <span>{selectedCountry.artist_count ?? 0} artists</span>
        </div>
      )}

      <div className="artist-list">
        {loading && <p className="sidebar-muted">Loading...</p>}
        {error && <p className="sidebar-error">{error}</p>}
        {!loading && !error && artists.length === 0 && (
          <p className="sidebar-muted">
            {hasFilters
              ? 'No artists match your filters.'
              : 'Select a country, genre, or draw a region on the map.'}
          </p>
        )}
        {artists.map((artist) => (
          <Link key={artist.id} to={`/artists/${artist.id}`} className="artist-card">
            {artist.image_url ? (
              <img src={artist.image_url} alt="" className="artist-card-img" />
            ) : (
              <div className="artist-card-img artist-card-img-placeholder">♪</div>
            )}
            <div className="artist-card-body">
              <span className="artist-name">{artist.name}</span>
              <span className="artist-meta">
                {artist.country_name || selectedCountry?.name}
                {artist.genres?.length > 0 && ` · ${artist.genres.slice(0, 3).join(', ')}`}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </aside>
  );
}

export default Sidebar;
