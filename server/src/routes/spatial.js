import { Router } from 'express';
import { query } from '../db/pool.js';
import { config } from '../config.js';

const router = Router();

router.get('/reverse', async (req, res, next) => {
  try {
    const { lat, lng } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ error: 'lat and lng are required' });
    }

    const result = await query(
      `SELECT c.id, c.iso_alpha2, c.iso_alpha3, c.name,
              COUNT(a.id)::int AS artist_count
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id
       WHERE ST_Contains(c.geom, ST_SetSRID(ST_MakePoint($1, $2), 4326))
       GROUP BY c.id
       LIMIT 1`,
      [Number(lng), Number(lat)]
    );

    if (result.rows[0]) {
      return res.json(result.rows[0]);
    }

    if (config.mapboxToken) {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=country&access_token=${config.mapboxToken}`
      );
      const data = await response.json();
      const feature = data.features?.[0];
      if (feature) {
        const countryName = feature.text || feature.place_name;
        const dbResult = await query(
          `SELECT c.id, c.iso_alpha2, c.iso_alpha3, c.name,
                  COUNT(a.id)::int AS artist_count
           FROM countries c
           LEFT JOIN artists a ON a.country_id = c.id
           WHERE c.name ILIKE $1 OR $1 = ANY(c.name_alt)
           GROUP BY c.id
           LIMIT 1`,
          [countryName]
        );
        if (dbResult.rows[0]) {
          return res.json(dbResult.rows[0]);
        }
        return res.json({ name: countryName, iso_alpha2: null, artist_count: 0 });
      }
    }

    res.json({ name: null, artist_count: 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/polygon-countries', async (req, res, next) => {
  try {
    const { coordinates } = req.body;
    if (!Array.isArray(coordinates) || coordinates.length < 3) {
      return res.status(400).json({ error: 'At least 3 polygon points are required' });
    }

    const ring = [...coordinates];
    const [fx, fy] = ring[0];
    const [lx, ly] = ring[ring.length - 1];
    if (fx !== lx || fy !== ly) ring.push([fx, fy]);

    const polygonGeoJSON = JSON.stringify({ type: 'Polygon', coordinates: [ring] });

    const result = await query(
      `SELECT c.iso_alpha2, c.name,
              COUNT(a.id)::int AS artist_count
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id
       WHERE c.geom IS NOT NULL
         AND ST_Intersects(
           c.geom,
           ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326))
         )
       GROUP BY c.id
       ORDER BY c.name`,
      [polygonGeoJSON]
    );

    res.json({ countries: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/bbox-countries', async (req, res, next) => {
  try {
    const { west, south, east, north } = req.body;
    if ([west, south, east, north].some((v) => v === undefined)) {
      return res.status(400).json({ error: 'west, south, east, north are required' });
    }

    const result = await query(
      `SELECT c.iso_alpha2, c.name,
              COUNT(a.id)::int AS artist_count
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id
       WHERE c.geom IS NOT NULL
         AND ST_Intersects(c.geom, ST_MakeEnvelope($1, $2, $3, $4, 4326))
       GROUP BY c.id
       ORDER BY c.name`,
      [Number(west), Number(south), Number(east), Number(north)]
    );

    res.json({ countries: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/bbox', async (req, res, next) => {
  try {
    const { west, south, east, north, genre } = req.body;
    if ([west, south, east, north].some((v) => v === undefined)) {
      return res.status(400).json({ error: 'west, south, east, north are required' });
    }

    const params = [Number(west), Number(south), Number(east), Number(north)];
    let genreFilter = '';

    if (genre) {
      params.push(`%${genre}%`);
      genreFilter = `AND EXISTS (
        SELECT 1 FROM artist_genres ag2
        JOIN genres g2 ON g2.id = ag2.genre_id
        WHERE ag2.artist_id = a.id AND g2.name ILIKE $${params.length}
      )`;
    }

    const result = await query(
      `SELECT a.id, a.name, a.artist_type, a.formed_year, a.image_url,
              c.iso_alpha2, c.name AS country_name,
              COALESCE(
                json_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL),
                '[]'::json
              ) AS genres
       FROM artists a
       JOIN countries c ON c.id = a.country_id
       LEFT JOIN artist_genres ag ON ag.artist_id = a.id
       LEFT JOIN genres g ON g.id = ag.genre_id
       WHERE c.centroid IS NOT NULL
         AND ST_Within(
           c.centroid,
           ST_MakeEnvelope($1, $2, $3, $4, 4326)
         )
         ${genreFilter}
       GROUP BY a.id, c.iso_alpha2, c.name
       ORDER BY a.mb_score DESC NULLS LAST, a.name
       LIMIT 100`,
      params
    );

    res.json({ artists: result.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
