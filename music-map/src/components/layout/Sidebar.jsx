import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { normalizeGenres } from '../../utils/normalizeGenres';
import './Sidebar.css';

const TOUR_STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'past', label: 'Past' },
  { id: 'current', label: 'Current' },
  { id: 'future', label: 'Future' },
];

function Sidebar({
  selectedCountry,
  onCountrySelect,
  countryFilters = [],
  onCountryFiltersChange,
  genre,
  onGenreChange,
  onClearAll,
  selectedTourIds = [],
  onToursChange,
  defaultTab = 'artists',
}) {
  const [tab, setTab] = useState(defaultTab);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('popular');
  const [artists, setArtists] = useState([]);
  const [countries, setCountries] = useState([]);
  const [genres, setGenres] = useState([]);
  const [stats, setStats] = useState(null);
  const [tours, setTours] = useState([]);
  const [tourStatus, setTourStatus] = useState('all');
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
    if (defaultTab === 'tours') setTab('tours');
  }, [defaultTab]);

  useEffect(() => {
    if (tab !== 'tours' || tours.length > 0) return;
    api
      .getTours()
      .then((data) => setTours(data || []))
      .catch(() => {});
  }, [tab, tours.length]);

  useEffect(() => {
    const loadArtists = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.searchArtists({
          q: query || undefined,
          genre: genre || undefined,
          country: countryFilters.length ? countryFilters.join(',') : undefined,
          sort,
          limit: 50,
        });
        setArtists(data.artists || []);
      } catch (err) {
        console.error('Failed to load artists:', err);
        setError(err.message);
        setArtists([]);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(loadArtists, 300);
    return () => clearTimeout(timer);
  }, [query, genre, countryFilters, sort]);

  const addCountryFilter = (iso2) => {
    if (!iso2 || countryFilters.includes(iso2)) return;
    const next = [...countryFilters, iso2];
    onCountryFiltersChange?.(next);
    if (next.length === 1) {
      const c = countries.find((x) => x.iso_alpha2 === iso2);
      if (c) {
        onCountrySelect?.({
          iso_alpha2: c.iso_alpha2,
          name: c.name,
          artist_count: c.artist_count,
        });
      }
    }
  };

  const removeCountryFilter = (iso2) => {
    onCountryFiltersChange?.(countryFilters.filter((x) => x !== iso2));
  };

  const countryName = (iso2) =>
    countries.find((c) => c.iso_alpha2 === iso2)?.name || iso2;

  const toggleTour = (id) => {
    const next = selectedTourIds.includes(id)
      ? selectedTourIds.filter((x) => x !== id)
      : [...selectedTourIds, id];
    onToursChange?.(next);
  };

  const visibleTours =
    tourStatus === 'all' ? tours : tours.filter((t) => t.status === tourStatus);

  const toursByArtist = visibleTours.reduce((acc, tour) => {
    (acc[tour.artist_name] = acc[tour.artist_name] || []).push(tour);
    return acc;
  }, {});

  const clearFilters = () => {
    setQuery('');
    onClearAll?.();
  };

  const hasFilters = query || genre || countryFilters.length > 0;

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
        <Link to="/add" className="sidebar-nav-add">+ Add band / tour</Link>
      </nav>

      <div className="sidebar-tabs">
        <button
          type="button"
          className={`sidebar-tab ${tab === 'artists' ? 'active' : ''}`}
          onClick={() => setTab('artists')}
        >
          Artists
        </button>
        <button
          type="button"
          className={`sidebar-tab ${tab === 'tours' ? 'active' : ''}`}
          onClick={() => setTab('tours')}
        >
          Tours
          {selectedTourIds.length > 0 && (
            <span className="sidebar-tab-badge">{selectedTourIds.length}</span>
          )}
        </button>
      </div>

      {tab === 'tours' ? (
        <div className="tour-list">
          <div className="tour-status-filters">
            {TOUR_STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`tour-status-chip ${tourStatus === f.id ? 'active' : ''}`}
                onClick={() => setTourStatus(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {selectedTourIds.length > 0 && (
            <button
              type="button"
              className="clear-filters-btn tour-clear-btn"
              onClick={() => onToursChange?.([])}
            >
              Clear selection ({selectedTourIds.length})
            </button>
          )}

          {tours.length === 0 && (
            <p className="sidebar-muted">Loading tours...</p>
          )}
          {tours.length > 0 && visibleTours.length === 0 && (
            <p className="sidebar-muted">No {tourStatus} tours.</p>
          )}

          {Object.entries(toursByArtist).map(([artistName, artistTours]) => (
            <div key={artistName} className="tour-group">
              <Link
                to={`/artists/${artistTours[0].artist_id}`}
                className="tour-group-artist"
              >
                {artistName}
              </Link>
              {artistTours.map((tour) => (
                <label key={tour.id} className="tour-item">
                  <input
                    type="checkbox"
                    checked={selectedTourIds.includes(tour.id)}
                    onChange={() => toggleTour(tour.id)}
                  />
                  <span className="tour-item-body">
                    <span className="tour-item-name">
                      {tour.tour_name}
                      <span className={`tour-status-badge tour-status-${tour.status}`}>
                        {tour.status}
                      </span>
                    </span>
                    <span className="tour-item-meta">
                      {tour.tour_year} · {tour.stop_count} stops
                    </span>
                  </span>
                  <Link
                    to={`/tours/${tour.id}/edit`}
                    className="tour-item-edit"
                    title="Edit tour"
                    onClick={(e) => e.stopPropagation()}
                  >
                    ✎
                  </Link>
                </label>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="sidebar-filters">
            <input
              type="search"
              placeholder="Search artists..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            <select
              value=""
              onChange={(e) => addCountryFilter(e.target.value)}
              aria-label="Add country filter"
            >
              <option value="">
                {countryFilters.length ? '+ Add another country...' : 'Filter by country...'}
              </option>
              {countries
                .filter((c) => !countryFilters.includes(c.iso_alpha2))
                .map((c) => (
                  <option key={c.iso_alpha2} value={c.iso_alpha2}>
                    {c.name} ({c.artist_count})
                  </option>
                ))}
            </select>

            {countryFilters.length > 0 && (
              <div className="country-chips">
                {countryFilters.map((iso2) => (
                  <span key={iso2} className="country-chip">
                    {countryName(iso2)}
                    <button
                      type="button"
                      onClick={() => removeCountryFilter(iso2)}
                      aria-label={`Remove ${countryName(iso2)}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <select
              value={genre}
              onChange={(e) => onGenreChange?.(e.target.value)}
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

          {genre && (
            <div className="filter-active-banner genre-banner">
              Map filtered: <strong>{genre}</strong>
            </div>
          )}

          {selectedCountry && (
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
                  : 'No artists in the database yet.'}
              </p>
            )}
            {artists.map((artist) => {
              const tags = normalizeGenres(artist.genres);
              return (
                <Link key={artist.id} to={`/artists/${artist.id}`} className="artist-card">
                  {artist.image_url && artist.image_url.startsWith('http') ? (
                    <img src={artist.image_url} alt="" className="artist-card-img" />
                  ) : (
                    <div className="artist-card-img artist-card-img-placeholder">♪</div>
                  )}
                  <div className="artist-card-body">
                    <span className="artist-name">{artist.name}</span>
                    <span className="artist-meta">
                      {artist.country_name || selectedCountry?.name}
                      {tags.length > 0 && ` · ${tags.slice(0, 3).join(', ')}`}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}

export default Sidebar;
