import { pool } from './pool.js';

const migrationSql = `
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS countries (
  id SERIAL PRIMARY KEY,
  iso_alpha2 CHAR(2) UNIQUE NOT NULL,
  iso_alpha3 CHAR(3) UNIQUE NOT NULL,
  name VARCHAR(128) NOT NULL,
  name_alt TEXT[] DEFAULT '{}',
  mb_area_id UUID,
  geom GEOMETRY(MultiPolygon, 4326),
  centroid GEOMETRY(Point, 4326)
);

CREATE TABLE IF NOT EXISTS genres (
  id SERIAL PRIMARY KEY,
  name VARCHAR(64) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS artists (
  id SERIAL PRIMARY KEY,
  mbid UUID UNIQUE,
  name VARCHAR(256) NOT NULL,
  sort_name VARCHAR(256),
  artist_type VARCHAR(32),
  country_id INT REFERENCES countries(id),
  formed_year SMALLINT,
  disbanded_year SMALLINT,
  mb_last_synced TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS artist_genres (
  artist_id INT REFERENCES artists(id) ON DELETE CASCADE,
  genre_id INT REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (artist_id, genre_id)
);

CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  artist_id INT REFERENCES artists(id) ON DELETE CASCADE,
  venue_name VARCHAR(256),
  event_date DATE,
  city_name VARCHAR(128),
  country_id INT REFERENCES countries(id),
  geom GEOMETRY(Point, 4326),
  source VARCHAR(64) DEFAULT 'manual'
);

CREATE TABLE IF NOT EXISTS sync_log (
  id SERIAL PRIMARY KEY,
  source VARCHAR(64) NOT NULL,
  entity_type VARCHAR(32),
  records_fetched INT DEFAULT 0,
  records_upserted INT DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status VARCHAR(16) DEFAULT 'running',
  error_msg TEXT
);

CREATE INDEX IF NOT EXISTS idx_countries_geom ON countries USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_artists_country ON artists(country_id);
CREATE INDEX IF NOT EXISTS idx_artists_name ON artists(name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_artists_name_country ON artists(name, country_id) WHERE country_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_geom ON events USING GIST (geom);

CREATE TABLE IF NOT EXISTS releases (
  id SERIAL PRIMARY KEY,
  artist_id INT REFERENCES artists(id) ON DELETE CASCADE,
  mbid UUID UNIQUE,
  title VARCHAR(512) NOT NULL,
  release_date DATE,
  release_type VARCHAR(64),
  cover_url TEXT
);

CREATE TABLE IF NOT EXISTS recordings (
  id SERIAL PRIMARY KEY,
  artist_id INT REFERENCES artists(id) ON DELETE CASCADE,
  mbid UUID UNIQUE,
  title VARCHAR(512) NOT NULL,
  length_ms INT
);

ALTER TABLE artists ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS mb_score INT DEFAULT 0;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS disambiguation VARCHAR(256);

CREATE INDEX IF NOT EXISTS idx_releases_artist ON releases(artist_id);
CREATE INDEX IF NOT EXISTS idx_recordings_artist ON recordings(artist_id);
CREATE INDEX IF NOT EXISTS idx_artists_score ON artists(mb_score DESC);
`;

async function migrate() {
  console.log('Running database migration...');
  await pool.query(migrationSql);
  console.log('Migration complete.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
