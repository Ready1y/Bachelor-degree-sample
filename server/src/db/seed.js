import { pool, query } from './pool.js';
import { MUSIC_COUNTRIES } from '../config.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const COUNTRY_ALIASES = {
  'United States of America': 'US',
  'United States': 'US',
  'United Kingdom': 'GB',
  'Great Britain': 'GB',
};

const GEOJSON_URL =
  'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson';

async function fetchCountryGeometries() {
  const response = await fetch(GEOJSON_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch country GeoJSON: ${response.status}`);
  }
  const geojson = await response.json();
  const byIso3 = new Map();
  const byName = new Map();

  for (const feature of geojson.features) {
    const props = feature.properties || {};
    const iso3 =
      props['ISO3166-1-Alpha-3'] ||
      props['ISO_A3'] ||
      props['ADM0_A3'];
    const name = props.name || props.NAME;
    if (name) byName.set(name.toLowerCase(), feature.geometry);
    if (iso3 && iso3 !== '-99') {
      byIso3.set(iso3, feature.geometry);
    }
  }

  return { byIso3, byName };
}

async function seedCountries({ byIso3, byName }) {
  for (const country of MUSIC_COUNTRIES) {
    const geometry =
      byIso3.get(country.iso3) ||
      byName.get(country.name.toLowerCase());
    const geomJson = geometry ? JSON.stringify(geometry) : null;

    await query(
      `INSERT INTO countries (iso_alpha2, iso_alpha3, name, name_alt, geom, centroid)
       VALUES ($1, $2, $3, $4,
         CASE WHEN $5::text IS NOT NULL
           THEN ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($5), 4326))
           ELSE NULL END,
         CASE WHEN $5::text IS NOT NULL
           THEN ST_Centroid(ST_SetSRID(ST_GeomFromGeoJSON($5), 4326))
           ELSE NULL END
       )
       ON CONFLICT (iso_alpha2) DO UPDATE SET
         name = EXCLUDED.name,
         geom = EXCLUDED.geom,
         centroid = EXCLUDED.centroid`,
      [country.iso2, country.iso3, country.name, [country.name], geomJson]
    );
  }

  console.log(`Seeded ${MUSIC_COUNTRIES.length} countries.`);
}

async function seedBandsFromJson() {
  const bandsPath = join(__dirname, '../../../music-map/public/bands.json');
  let bandsData;

  try {
    bandsData = JSON.parse(readFileSync(bandsPath, 'utf-8'));
  } catch {
    console.warn('bands.json not found, skipping manual band seed.');
    return;
  }

  for (const [countryName, bands] of Object.entries(bandsData)) {
    let iso2 = COUNTRY_ALIASES[countryName];

    if (!iso2) {
      const match = MUSIC_COUNTRIES.find(
        (c) => c.name.toLowerCase() === countryName.toLowerCase()
      );
      iso2 = match?.iso2;
    }

    if (!iso2) {
      console.warn(`Skipping bands for unknown country: ${countryName}`);
      continue;
    }

    const countryResult = await query(
      'SELECT id FROM countries WHERE iso_alpha2 = $1',
      [iso2]
    );
    const countryId = countryResult.rows[0]?.id;
    if (!countryId) continue;

    for (const band of bands) {
      const name = typeof band === 'string' ? band : band.name;
      const genreName = typeof band === 'object' ? band.genre : null;

      const artistResult = await query(
        `INSERT INTO artists (name, country_id, mb_last_synced)
         VALUES ($1, $2, NOW())
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [name, countryId]
      );

      let artistId = artistResult.rows[0]?.id;
      if (!artistId) {
        const existing = await query(
          'SELECT id FROM artists WHERE name = $1 AND country_id = $2',
          [name, countryId]
        );
        artistId = existing.rows[0]?.id;
      }

      if (genreName && artistId) {
        const genreResult = await query(
          `INSERT INTO genres (name) VALUES ($1)
           ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [genreName]
        );
        const genreId = genreResult.rows[0].id;
        await query(
          `INSERT INTO artist_genres (artist_id, genre_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [artistId, genreId]
        );
      }
    }
  }

  console.log('Seeded bands from bands.json.');
}

async function seed() {
  console.log('Fetching country geometries...');
  const geometryMaps = await fetchCountryGeometries();
  await seedCountries(geometryMaps);
  await seedBandsFromJson();
  console.log('Seed complete.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
