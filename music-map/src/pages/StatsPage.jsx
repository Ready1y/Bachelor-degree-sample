import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import './StatsPage.css';

function StatsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="stats-page">
        <p>Loading statistics...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="stats-page">
        <Link to="/" className="back-link">← Back to map</Link>
        <p className="stats-error">{error || 'Failed to load stats'}</p>
      </div>
    );
  }

  const maxArtists = Math.max(
    ...stats.artists_by_country.map((c) => c.artist_count),
    1
  );

  return (
    <div className="stats-page">
      <Link to="/" className="back-link">← Back to map</Link>
      <h1>Data Coverage & Statistics</h1>
      <p className="stats-lead">Overview of the Music Map dataset for thesis evaluation.</p>

      <div className="stats-totals">
        <div className="stat-card">
          <span className="stat-value">{stats.totals.artists}</span>
          <span className="stat-label">Artists</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.totals.countries}</span>
          <span className="stat-label">Countries</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.totals.genres}</span>
          <span className="stat-label">Genres</span>
        </div>
      </div>

      <section>
        <h2>Artists per country</h2>
        <div className="coverage-bars">
          {stats.artists_by_country.map((c) => (
            <div key={c.iso_alpha2} className="coverage-row">
              <span className="coverage-name">{c.name}</span>
              <div className="coverage-bar-track">
                <div
                  className="coverage-bar-fill"
                  style={{ width: `${(c.artist_count / maxArtists) * 100}%` }}
                />
              </div>
              <span className="coverage-count">{c.artist_count}</span>
            </div>
          ))}
        </div>
      </section>

      {stats.recent_syncs?.length > 0 && (
        <section>
          <h2>Recent MusicBrainz syncs</h2>
          <table className="sync-table">
            <thead>
              <tr>
                <th>Country</th>
                <th>Status</th>
                <th>Synced</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_syncs.map((s, i) => (
                <tr key={i} className={s.status === 'failed' ? 'sync-failed' : ''}>
                  <td>{s.entity_type}</td>
                  <td>{s.status}</td>
                  <td>{s.records_upserted} / {s.records_fetched}</td>
                  <td>{new Date(s.finished_at || s.started_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

export default StatsPage;
