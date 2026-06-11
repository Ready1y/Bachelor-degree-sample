import { pool, query } from './pool.js';
import { EXCLUDED_COUNTRIES } from '../config.js';

const GEOJSON_URL =
  'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson';

async function seedAllCountries() {
  console.log('Fetching world country geometries...');
  const response = await fetch(GEOJSON_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch country GeoJSON: ${response.status}`);
  }
  const geojson = await response.json();

  let upserted = 0;
  let skipped = 0;

  for (const feature of geojson.features) {
    const props = feature.properties || {};
    const iso2 = props['ISO3166-1-Alpha-2'];
    const iso3 = props['ISO3166-1-Alpha-3'];
    const name = props.name;

    if (!iso2 || !iso3 || !name || iso2.length !== 2 || iso3.length !== 3) {
      skipped++;
      continue;
    }
    if (EXCLUDED_COUNTRIES.includes(iso2)) {
      skipped++;
      continue;
    }

    const geomJson = JSON.stringify(feature.geometry);

    await query(
      `INSERT INTO countries (iso_alpha2, iso_alpha3, name, name_alt, geom, centroid)
       VALUES ($1, $2, $3, $4,
         ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($5), 4326)),
         ST_Centroid(ST_SetSRID(ST_GeomFromGeoJSON($5), 4326))
       )
       ON CONFLICT (iso_alpha2) DO UPDATE SET
         name = EXCLUDED.name,
         geom = COALESCE(countries.geom, EXCLUDED.geom),
         centroid = COALESCE(countries.centroid, EXCLUDED.centroid)`,
      [iso2, iso3, name.slice(0, 128), [name], geomJson]
    );
    upserted++;
  }

  console.log(`Seeded ${upserted} countries (${skipped} skipped).`);
  await pool.end();
}

seedAllCountries().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
