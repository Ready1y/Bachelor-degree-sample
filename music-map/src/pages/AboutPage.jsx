import { Link } from 'react-router-dom';
import './AboutPage.css';

function AboutPage() {
  return (
    <div className="about-page">
      <Link to="/" className="back-link">← Back to map</Link>

      <h1>Interactive Geospatial Visualization of Music Bands</h1>
      <p className="about-lead">
        Diploma project demonstrating how non-geographic cultural data (music artists)
        can be explored through geographic space.
      </p>

      <section>
        <h2>Technology stack</h2>
        <ul>
          <li>Frontend: React + Vite + Mapbox GL JS</li>
          <li>Backend: Node.js + Express</li>
          <li>Database: PostgreSQL + PostGIS</li>
          <li>Data: MusicBrainz API, Natural Earth country boundaries</li>
        </ul>
      </section>

      <section>
        <h2>Data sources & attribution</h2>
        <ul>
          <li>
            <a href="https://musicbrainz.org/" target="_blank" rel="noopener noreferrer">
              MusicBrainz
            </a>{' '}
            — artist metadata (CC0)
          </li>
          <li>
            <a
              href="https://github.com/datasets/geo-countries"
              target="_blank"
              rel="noopener noreferrer"
            >
              geo-countries
            </a>{' '}
            — country boundary GeoJSON
          </li>
          <li>Mapbox — base map tiles and geocoding fallback</li>
        </ul>
      </section>

      <section>
        <h2>Known limitations</h2>
        <ul>
          <li>MusicBrainz area data is incomplete for some artists</li>
          <li>Artist–country association uses MusicBrainz area, not birth city</li>
          <li>Sync is rate-limited to 1 request/second per MusicBrainz policy</li>
        </ul>
      </section>
    </div>
  );
}

export default AboutPage;
