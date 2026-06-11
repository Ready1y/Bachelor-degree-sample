import { pool, query } from './pool.js';

const TOURS = [
  {
    artistName: 'Bruce Springsteen',
    tourName: 'Springsteen and E Street Band 2023 European Tour',
    year: 2023,
    description:
      'European stadium tour — documented stops in Ireland, UK, Germany, Italy, Spain, Poland.',
    source: 'wikipedia/setlist.fm',
    stops: [
      { city: 'Dublin', venue: 'RDS Arena', country: 'IE', lng: -6.228, lat: 53.334, date: '2023-05-05', crowd: 40000 },
      { city: 'London', venue: 'Wembley Stadium', country: 'GB', lng: -0.2796, lat: 51.556, date: '2023-06-30', crowd: 75000 },
      { city: 'Paris', venue: 'Stade de France', country: 'FR', lng: 2.36, lat: 48.924, date: '2023-06-24', crowd: 78000 },
      { city: 'Berlin', venue: 'Olympiastadion', country: 'DE', lng: 13.239, lat: 52.514, date: '2023-07-12', crowd: 70000 },
      { city: 'Warsaw', venue: 'PGE Narodowy', country: 'PL', lng: 21.045, lat: 52.239, date: '2023-07-15', crowd: 60000 },
      { city: 'Madrid', venue: 'Estadio Metropolitano', country: 'ES', lng: -3.599, lat: 40.432, date: '2023-06-28', crowd: 65000 },
    ],
  },
  {
    artistName: 'The Beatles',
    tourName: 'The Beatles 1964 World Tour',
    year: 1964,
    description: 'Historic world tour including UK, Europe, USA, and Australia.',
    source: 'wikipedia',
    stops: [
      { city: 'London', venue: 'Hammersmith Odeon', country: 'GB', lng: -0.223, lat: 51.49, date: '1964-05-31', crowd: 3500 },
      { city: 'Paris', venue: 'Olympia', country: 'FR', lng: 2.328, lat: 48.87, date: '1964-01-16', crowd: 2000 },
      { city: 'New York', venue: 'Shea Stadium', country: 'US', lng: -73.8458, lat: 40.7571, date: '1965-08-15', crowd: 55600 },
      { city: 'Los Angeles', venue: 'Hollywood Bowl', country: 'US', lng: -118.389, lat: 34.112, date: '1964-08-23', crowd: 17500 },
      { city: 'Amsterdam', venue: 'Blokker', country: 'NL', lng: 5.1, lat: 52.57, date: '1964-06-06', crowd: 7000 },
    ],
  },
  {
    artistName: 'U2',
    tourName: 'The Joshua Tree Tour 2017',
    year: 2017,
    description: '30th anniversary tour celebrating The Joshua Tree album.',
    source: 'u2.com/wikipedia',
    stops: [
      { city: 'Dublin', venue: 'Croke Park', country: 'IE', lng: -6.252, lat: 53.36, date: '2017-07-22', crowd: 80000 },
      { city: 'London', venue: 'Twickenham Stadium', country: 'GB', lng: -0.341, lat: 51.456, date: '2017-07-08', crowd: 80000 },
      { city: 'Paris', venue: 'Stade de France', country: 'FR', lng: 2.36, lat: 48.924, date: '2017-07-25', crowd: 78000 },
      { city: 'Rome', venue: 'Stadio Olimpico', country: 'IT', lng: 12.455, lat: 41.934, date: '2017-07-15', crowd: 70000 },
      { city: 'Berlin', venue: 'Olympiastadion', country: 'DE', lng: 13.239, lat: 52.514, date: '2017-07-29', crowd: 70000 },
    ],
  },
  {
    artistName: 'Lady Pank',
    tourName: 'Lady Pank Polish Arena Tour 2019',
    year: 2019,
    description: 'Major Polish rock band arena tour across Poland.',
    source: 'manual',
    stops: [
      { city: 'Warsaw', venue: 'Torwar', country: 'PL', lng: 21.002, lat: 52.225, date: '2019-03-15', crowd: 4800 },
      { city: 'Kraków', venue: 'Tauron Arena', country: 'PL', lng: 19.984, lat: 50.067, date: '2019-03-22', crowd: 15000 },
      { city: 'Gdańsk', venue: 'Ergo Arena', country: 'PL', lng: 18.568, lat: 54.426, date: '2019-04-05', crowd: 11000 },
      { city: 'Wrocław', venue: 'Hala Stulecia', country: 'PL', lng: 17.077, lat: 51.107, date: '2019-04-12', crowd: 10000 },
      { city: 'Poznań', venue: 'MTP Arena', country: 'PL', lng: 16.91, lat: 52.406, date: '2019-04-19', crowd: 12000 },
    ],
  },
  {
    artistName: 'Metallica',
    tourName: 'M72 World Tour — European Leg 2026',
    year: 2026,
    description:
      'M72 returns to Europe May–July 2026: 16 stadium shows in 12 cities, in-the-round stage with the Snake Pit. Support: Gojira, Knocked Loose, Pantera, Avatar.',
    source: 'metallica.com',
    stops: [
      { city: 'Athens', venue: 'Olympic Stadium', country: 'GR', lng: 23.741, lat: 38.036, date: '2026-05-09', crowd: 70000 },
      { city: 'Bucharest', venue: 'Arena Națională', country: 'RO', lng: 26.152, lat: 44.437, date: '2026-05-13', crowd: 55000 },
      { city: 'Chorzów', venue: 'Stadion Śląski', country: 'PL', lng: 18.972, lat: 50.275, date: '2026-05-19', crowd: 55000 },
      { city: 'Frankfurt', venue: 'Deutsche Bank Park', country: 'DE', lng: 8.6455, lat: 50.0686, date: '2026-05-22', crowd: 51000 },
      { city: 'Zürich', venue: 'Stadion Letzigrund', country: 'CH', lng: 8.5039, lat: 47.3828, date: '2026-05-27', crowd: 30000 },
      { city: 'Berlin', venue: 'Olympiastadion', country: 'DE', lng: 13.239, lat: 52.514, date: '2026-05-30', crowd: 70000 },
      { city: 'Bologna', venue: 'Stadio Renato Dall’Ara', country: 'IT', lng: 11.3098, lat: 44.4923, date: '2026-06-03', crowd: 38000 },
      { city: 'Budapest', venue: 'Puskás Aréna', country: 'HU', lng: 19.0972, lat: 47.5031, date: '2026-06-11', crowd: 67000 },
      { city: 'Dublin', venue: 'Aviva Stadium', country: 'IE', lng: -6.2284, lat: 53.3352, date: '2026-06-19', crowd: 51000 },
      { city: 'Glasgow', venue: 'Hampden Park', country: 'GB', lng: -4.2519, lat: 55.8259, date: '2026-06-25', crowd: 51000 },
      { city: 'Cardiff', venue: 'Principality Stadium', country: 'GB', lng: -3.1826, lat: 51.4782, date: '2026-06-28', crowd: 74000 },
      { city: 'London', venue: 'London Stadium', country: 'GB', lng: -0.0166, lat: 51.5387, date: '2026-07-03', crowd: 80000 },
    ],
  },
  {
    artistName: 'Taylor Swift',
    tourName: 'The Eras Tour 2024',
    year: 2024,
    description: 'Record-breaking stadium tour — European leg summer 2024.',
    source: 'wikipedia',
    stops: [
      { city: 'Paris', venue: 'La Défense Arena', country: 'FR', lng: 2.229, lat: 48.895, date: '2024-05-09', crowd: 40000 },
      { city: 'London', venue: 'Wembley Stadium', country: 'GB', lng: -0.2796, lat: 51.556, date: '2024-06-21', crowd: 90000 },
      { city: 'Amsterdam', venue: 'Johan Cruyff Arena', country: 'NL', lng: 4.941, lat: 52.314, date: '2024-07-04', crowd: 50000 },
      { city: 'Milan', venue: 'San Siro', country: 'IT', lng: 9.124, lat: 45.478, date: '2024-07-13', crowd: 65000 },
      { city: 'Warsaw', venue: 'PGE Narodowy', country: 'PL', lng: 21.045, lat: 52.239, date: '2024-08-01', crowd: 60000 },
    ],
  },
];

async function findArtistId(name) {
  const result = await query(
    `SELECT id FROM artists WHERE name ILIKE $1 ORDER BY mb_score DESC NULLS LAST LIMIT 1`,
    [`%${name}%`]
  );
  return result.rows[0]?.id;
}

async function seedTour(tour) {
  const artistId = await findArtistId(tour.artistName);
  if (!artistId) {
    console.warn(`  skip "${tour.tourName}" — artist "${tour.artistName}" not in DB`);
    return;
  }

  const coords = tour.stops.map((s) => `${s.lng} ${s.lat}`).join(', ');
  const lineWkt = `LINESTRING(${coords})`;

  const existing = await query(
    `SELECT id FROM tour_routes WHERE artist_id = $1 AND tour_name = $2`,
    [artistId, tour.tourName]
  );

  let tourId = existing.rows[0]?.id;
  if (tourId) {
    await query('DELETE FROM tour_stops WHERE tour_id = $1', [tourId]);
    await query(
      `UPDATE tour_routes SET tour_year=$1, description=$2,
       route_geom=ST_SetSRID(ST_GeomFromText($3), 4326), source=$4 WHERE id=$5`,
      [tour.year, tour.description, lineWkt, tour.source, tourId]
    );
  } else {
    const tourResult = await query(
      `INSERT INTO tour_routes (artist_id, tour_name, tour_year, description, route_geom, source)
       VALUES ($1, $2, $3, $4, ST_SetSRID(ST_GeomFromText($5), 4326), $6)
       RETURNING id`,
      [artistId, tour.tourName, tour.year, tour.description, lineWkt, tour.source]
    );
    tourId = tourResult.rows[0]?.id;
  }
  if (!tourId) return;

  for (let i = 0; i < tour.stops.length; i++) {
    const stop = tour.stops[i];
    await query(
      `INSERT INTO tour_stops (tour_id, stop_order, city_name, venue_name, event_date, country_iso2, crowd_size, geom)
       VALUES ($1, $2, $3, $4, $5, $6, $7, ST_SetSRID(ST_MakePoint($8, $9), 4326))`,
      [
        tourId,
        i + 1,
        stop.city,
        stop.venue,
        stop.date,
        stop.country,
        stop.crowd || null,
        stop.lng,
        stop.lat,
      ]
    );
  }

  console.log(`  ✓ ${tour.tourName} (${tour.stops.length} stops)`);
}

async function seed() {
  console.log('Seeding concert tour routes...\n');
  for (const tour of TOURS) {
    await seedTour(tour);
  }
  console.log('\nTour seed complete.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Tour seed failed:', err.message);
  process.exit(1);
});
