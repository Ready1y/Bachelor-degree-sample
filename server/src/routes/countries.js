import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT c.id, c.iso_alpha2, c.iso_alpha3, c.name,
              COUNT(a.id)::int AS artist_count
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id
       GROUP BY c.id
       ORDER BY c.name`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.get('/geojson', async (req, res, next) => {
  try {
    const { genre } = req.query;
    const params = [];
    let genreFilter = '';

    if (genre) {
      params.push(`%${genre}%`);
      genreFilter = `AND EXISTS (
        SELECT 1 FROM artist_genres ag
        JOIN genres g ON g.id = ag.genre_id
        WHERE ag.artist_id = a.id AND g.name ILIKE $${params.length}
      )`;
    }

    const result = await query(
      `SELECT c.iso_alpha2, c.iso_alpha3, c.name,
              COUNT(DISTINCT a.id)::int AS artist_count,
              ST_AsGeoJSON(c.geom)::json AS geometry
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id ${genreFilter}
       WHERE c.geom IS NOT NULL
       GROUP BY c.id`,
      params
    );

    const features = result.rows.map((row) => ({
      type: 'Feature',
      properties: {
        iso2: row.iso_alpha2,
        iso3: row.iso_alpha3,
        name: row.name,
        artist_count: row.artist_count,
      },
      geometry: row.geometry,
    }));

    res.json({ type: 'FeatureCollection', features });
  } catch (err) {
    next(err);
  }
});

router.get('/:iso2', async (req, res, next) => {
  try {
    const iso2 = req.params.iso2.toUpperCase();
    const result = await query(
      `SELECT c.id, c.iso_alpha2, c.iso_alpha3, c.name,
              COUNT(a.id)::int AS artist_count
       FROM countries c
       LEFT JOIN artists a ON a.country_id = c.id
       WHERE c.iso_alpha2 = $1
       GROUP BY c.id`,
      [iso2]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Country not found' });
    }

    const genres = await query(
      `SELECT g.name, COUNT(*)::int AS count
       FROM artists a
       JOIN artist_genres ag ON ag.artist_id = a.id
       JOIN genres g ON g.id = ag.genre_id
       JOIN countries c ON c.id = a.country_id
       WHERE c.iso_alpha2 = $1
       GROUP BY g.name
       ORDER BY count DESC
       LIMIT 10`,
      [iso2]
    );

    res.json({ ...result.rows[0], top_genres: genres.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:iso2/artists', async (req, res, next) => {
  try {
    const iso2 = req.params.iso2.toUpperCase();
    const { genre, sort = 'popular', page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let sql = `
      SELECT a.id, a.mbid, a.name, a.artist_type, a.formed_year, a.image_url, a.mb_score,
             COALESCE(
               (SELECT json_agg(sub.name ORDER BY sub.name)
                FROM (SELECT DISTINCT g2.name FROM artist_genres ag3
                      JOIN genres g2 ON g2.id = ag3.genre_id
                      WHERE ag3.artist_id = a.id) sub),
               '[]'::json
             ) AS genres
      FROM artists a
      JOIN countries c ON c.id = a.country_id
    `;
    const params = [iso2];
    const conditions = ['c.iso_alpha2 = $1'];

    if (genre) {
      params.push(genre);
      conditions.push(`EXISTS (
        SELECT 1 FROM artist_genres ag2
        JOIN genres g2 ON g2.id = ag2.genre_id
        WHERE ag2.artist_id = a.id AND g2.name ILIKE $${params.length}
      )`);
    }

    const orderBy =
      sort === 'name'
        ? 'a.name ASC'
        : 'a.mb_score DESC NULLS LAST, a.name ASC';

    sql += ` WHERE ${conditions.join(' AND ')}
             GROUP BY a.id
             ORDER BY ${orderBy}
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), offset);

    const result = await query(sql, params);
    res.json({ artists: result.rows, page: Number(page), limit: Number(limit) });
  } catch (err) {
    next(err);
  }
});

export default router;
