import { Router } from 'express';
import { query } from '../db/pool.js';
import { config } from '../config.js';

const router = Router();

async function geocodeCity(city, countryIso2) {
  if (!config.mapboxToken) return null;
  const params = new URLSearchParams({
    access_token: config.mapboxToken,
    types: 'place',
    limit: '1',
  });
  if (countryIso2) params.set('country', countryIso2.toLowerCase());
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(city)}.json?${params}`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const data = await response.json();
  const center = data.features?.[0]?.center;
  return center ? { lng: center[0], lat: center[1] } : null;
}

router.get('/geojson', async (req, res, next) => {
  try {
    const { artistId, country, ids } = req.query;
    const params = [];
    const conditions = ['tr.route_geom IS NOT NULL'];

    const tourIds = ids
      ? ids.split(',').map(Number).filter((n) => Number.isInteger(n))
      : null;

    if (tourIds?.length) {
      params.push(tourIds);
      conditions.push(`tr.id = ANY($${params.length})`);
    }
    if (artistId) {
      params.push(artistId);
      conditions.push(`tr.artist_id = $${params.length}`);
    }
    if (country) {
      params.push(country.toUpperCase());
      conditions.push(`EXISTS (
        SELECT 1 FROM tour_stops ts
        WHERE ts.tour_id = tr.id AND ts.country_iso2 = $${params.length}
      )`);
    }

    const routes = await query(
      `SELECT tr.id, tr.tour_name, tr.tour_year, tr.description, tr.source,
              a.id AS artist_id, a.name AS artist_name,
              ST_AsGeoJSON(tr.route_geom)::json AS geometry
       FROM tour_routes tr
       JOIN artists a ON a.id = tr.artist_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY tr.tour_year DESC`,
      params
    );

    const routeFeatures = routes.rows.map((row) => ({
      type: 'Feature',
      properties: {
        type: 'route',
        tour_id: row.id,
        tour_name: row.tour_name,
        tour_year: row.tour_year,
        artist_id: row.artist_id,
        artist_name: row.artist_name,
        description: row.description,
        source: row.source,
      },
      geometry: row.geometry,
    }));

    const stopParams = [];
    let stopSql = `
      SELECT ts.id, ts.stop_order, ts.city_name, ts.venue_name, ts.event_date,
             ts.country_iso2, ts.crowd_size, tr.tour_name, a.name AS artist_name, a.id AS artist_id,
             ST_AsGeoJSON(ts.geom)::json AS geometry
      FROM tour_stops ts
      JOIN tour_routes tr ON tr.id = ts.tour_id
      JOIN artists a ON a.id = tr.artist_id
      WHERE ts.geom IS NOT NULL
    `;

    if (tourIds?.length) {
      stopParams.push(tourIds);
      stopSql += ` AND tr.id = ANY($${stopParams.length})`;
    }
    if (artistId) {
      stopParams.push(artistId);
      stopSql += ` AND tr.artist_id = $${stopParams.length}`;
    }
    if (country) {
      stopParams.push(country.toUpperCase());
      stopSql += ` AND ts.country_iso2 = $${stopParams.length}`;
    }
    stopSql += ' ORDER BY tr.tour_year DESC, ts.stop_order';

    const stops = await query(stopSql, stopParams);

    const stopFeatures = stops.rows.map((row) => ({
      type: 'Feature',
      properties: {
        type: 'stop',
        stop_id: row.id,
        city_name: row.city_name,
        venue_name: row.venue_name,
        event_date: row.event_date,
        country_iso2: row.country_iso2,
        crowd_size: row.crowd_size,
        tour_name: row.tour_name,
        artist_id: row.artist_id,
        artist_name: row.artist_name,
        stop_order: row.stop_order,
      },
      geometry: row.geometry,
    }));

    res.json({
      type: 'FeatureCollection',
      features: [...routeFeatures, ...stopFeatures],
    });
  } catch (err) {
    next(err);
  }
});

router.get('/artist/:artistId', async (req, res, next) => {
  try {
    const tours = await query(
      `SELECT tr.id, tr.tour_name, tr.tour_year, tr.description, tr.source,
              (SELECT json_agg(json_build_object(
                'id', ts.id, 'order', ts.stop_order, 'city', ts.city_name,
                'venue', ts.venue_name, 'date', ts.event_date, 'country', ts.country_iso2,
                'lng', ST_X(ts.geom), 'lat', ST_Y(ts.geom)
              ) ORDER BY ts.stop_order)
               FROM tour_stops ts WHERE ts.tour_id = tr.id) AS stops
       FROM tour_routes tr
       WHERE tr.artist_id = $1
       ORDER BY tr.tour_year DESC`,
      [req.params.artistId]
    );
    res.json(tours.rows);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT tr.id, tr.tour_name, tr.tour_year, a.id AS artist_id, a.name AS artist_name,
              (SELECT COUNT(*)::int FROM tour_stops ts WHERE ts.tour_id = tr.id) AS stop_count,
              (SELECT MIN(ts.event_date) FROM tour_stops ts WHERE ts.tour_id = tr.id) AS date_start,
              (SELECT MAX(ts.event_date) FROM tour_stops ts WHERE ts.tour_id = tr.id) AS date_end
       FROM tour_routes tr
       JOIN artists a ON a.id = tr.artist_id
       ORDER BY tr.tour_year DESC`
    );

    const today = new Date().toISOString().slice(0, 10);
    const currentYear = new Date().getFullYear();

    const tours = result.rows.map((tour) => {
      let status;
      if (tour.date_start && tour.date_end) {
        const start = new Date(tour.date_start).toISOString().slice(0, 10);
        const end = new Date(tour.date_end).toISOString().slice(0, 10);
        status = end < today ? 'past' : start > today ? 'future' : 'current';
      } else {
        status =
          tour.tour_year < currentYear
            ? 'past'
            : tour.tour_year > currentYear
              ? 'future'
              : 'current';
      }
      return { ...tour, status };
    });

    res.json(tours);
  } catch (err) {
    next(err);
  }
});

router.get('/:id(\\d+)', async (req, res, next) => {
  try {
    const tour = await query(
      `SELECT tr.id, tr.tour_name, tr.tour_year, tr.description, tr.source,
              a.id AS artist_id, a.name AS artist_name
       FROM tour_routes tr
       JOIN artists a ON a.id = tr.artist_id
       WHERE tr.id = $1`,
      [req.params.id]
    );

    if (!tour.rows[0]) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const stops = await query(
      `SELECT id, stop_order, city_name, venue_name, event_date, country_iso2, crowd_size,
              ST_X(geom) AS lng, ST_Y(geom) AS lat
       FROM tour_stops WHERE tour_id = $1 ORDER BY stop_order`,
      [req.params.id]
    );

    res.json({ ...tour.rows[0], stops: stops.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { artist_id, tour_name, tour_year, description, stops = [] } = req.body;

    if (!artist_id) return res.status(400).json({ error: 'artist_id is required' });
    if (!tour_name?.trim()) return res.status(400).json({ error: 'Tour name is required' });

    const validStops = stops.filter((s) => s.city?.trim());
    if (validStops.length < 2) {
      return res.status(400).json({ error: 'At least 2 stops with city names are required' });
    }

    const artist = await query('SELECT id FROM artists WHERE id = $1', [artist_id]);
    if (!artist.rows[0]) {
      return res.status(404).json({ error: 'Artist not found' });
    }

    const resolved = [];
    for (const stop of validStops) {
      let lng = Number(stop.lng);
      let lat = Number(stop.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || (lng === 0 && lat === 0)) {
        const geo = await geocodeCity(stop.city.trim(), stop.country_iso2);
        if (!geo) {
          return res.status(422).json({
            error: `Could not find coordinates for city "${stop.city}". Check the spelling or provide lng/lat manually.`,
          });
        }
        lng = geo.lng;
        lat = geo.lat;
      }
      resolved.push({ ...stop, lng, lat });
    }

    const lineWkt = `LINESTRING(${resolved.map((s) => `${s.lng} ${s.lat}`).join(', ')})`;

    const tourResult = await query(
      `INSERT INTO tour_routes (artist_id, tour_name, tour_year, description, route_geom, source)
       VALUES ($1, $2, $3, $4, ST_SetSRID(ST_GeomFromText($5), 4326), 'user')
       RETURNING id`,
      [artist_id, tour_name.trim(), tour_year || null, description?.trim() || null, lineWkt]
    );
    const tourId = tourResult.rows[0].id;

    for (let i = 0; i < resolved.length; i++) {
      const stop = resolved[i];
      await query(
        `INSERT INTO tour_stops (tour_id, stop_order, city_name, venue_name, event_date, country_iso2, crowd_size, geom)
         VALUES ($1, $2, $3, $4, $5, $6, $7, ST_SetSRID(ST_MakePoint($8, $9), 4326))`,
        [
          tourId,
          i + 1,
          stop.city.trim(),
          stop.venue?.trim() || null,
          stop.date || null,
          stop.country_iso2?.toUpperCase() || null,
          stop.crowd_size ? Number(stop.crowd_size) : null,
          stop.lng,
          stop.lat,
        ]
      );
    }

    res.status(201).json({ id: tourId, tour_name: tour_name.trim(), stops: resolved.length });
  } catch (err) {
    next(err);
  }
});

router.put('/:id(\\d+)', async (req, res, next) => {
  try {
    const tourId = Number(req.params.id);
    const { tour_name, tour_year, description, stops = [] } = req.body;

    if (!tour_name?.trim()) {
      return res.status(400).json({ error: 'Tour name is required' });
    }
    const validStops = stops.filter((s) => s.city?.trim());
    if (validStops.length < 2) {
      return res.status(400).json({ error: 'At least 2 stops with city names are required' });
    }

    const existing = await query('SELECT id FROM tour_routes WHERE id = $1', [tourId]);
    if (!existing.rows[0]) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const resolved = [];
    for (const stop of validStops) {
      let lng = Number(stop.lng);
      let lat = Number(stop.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || (lng === 0 && lat === 0)) {
        const geo = await geocodeCity(stop.city.trim(), stop.country_iso2);
        if (!geo) {
          return res.status(422).json({
            error: `Could not find coordinates for city "${stop.city}". Check the spelling or provide lng/lat manually.`,
          });
        }
        lng = geo.lng;
        lat = geo.lat;
      }
      resolved.push({ ...stop, lng, lat });
    }

    const lineWkt = `LINESTRING(${resolved.map((s) => `${s.lng} ${s.lat}`).join(', ')})`;

    await query(
      `UPDATE tour_routes SET tour_name = $1, tour_year = $2, description = $3,
         route_geom = ST_SetSRID(ST_GeomFromText($4), 4326)
       WHERE id = $5`,
      [tour_name.trim(), tour_year || null, description?.trim() || null, lineWkt, tourId]
    );

    await query('DELETE FROM tour_stops WHERE tour_id = $1', [tourId]);
    for (let i = 0; i < resolved.length; i++) {
      const stop = resolved[i];
      await query(
        `INSERT INTO tour_stops (tour_id, stop_order, city_name, venue_name, event_date, country_iso2, crowd_size, geom)
         VALUES ($1, $2, $3, $4, $5, $6, $7, ST_SetSRID(ST_MakePoint($8, $9), 4326))`,
        [
          tourId,
          i + 1,
          stop.city.trim(),
          stop.venue?.trim() || null,
          stop.date || null,
          stop.country_iso2?.toUpperCase() || null,
          stop.crowd_size ? Number(stop.crowd_size) : null,
          stop.lng,
          stop.lat,
        ]
      );
    }

    res.json({ id: tourId, tour_name: tour_name.trim(), stops: resolved.length });
  } catch (err) {
    next(err);
  }
});

export default router;
