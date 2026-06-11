import { Link } from 'react-router-dom';
import './AboutPage.css';

function AboutPage() {
  return (
    <div className="about-page">
      <Link to="/" className="back-link">← Back to map</Link>

      <h1>
        Implementation of an Interactive Geospatial Web Application for
        Visualization of Music Bands Data in JS and React
      </h1>
      <p className="about-lead">
        Diploma project — an interactive geospatial web application built with
        JavaScript and React for visualizing music bands data on a world map.
      </p>

      <section>
        <h2>What the app does</h2>
        <ul>
          <li>
            <strong>Country choropleth</strong> — countries are shaded by how many
            artists they have; a genre filter recolors the map to show where a genre
            is concentrated.
          </li>
          <li>
            <strong>Freehand region selection</strong> — draw any shape with the pen
            tool and every country it touches becomes a filter for the artist list.
          </li>
          <li>
            <strong>Artists, albums, songs</strong> — searchable catalog ingested from
            MusicBrainz, with album pages and full tracklists.
          </li>
          <li>
            <strong>Concert tours</strong> — documented tour routes drawn as arrows
            between numbered stops; point size encodes the crowd size at each show,
            and tours can be filtered by past / current / future status.
          </li>
          <li>
            <strong>Data management</strong> — bands, albums, songs and tours can be
            added, edited and deleted directly in the app; tour stop coordinates are
            geocoded automatically from city names.
          </li>
          <li>
            <strong>Statistics</strong> — a coverage dashboard with totals, artists by
            country and genre distribution.
          </li>
        </ul>
      </section>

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
