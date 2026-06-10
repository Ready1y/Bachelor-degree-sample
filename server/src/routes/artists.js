import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/geojson', async (req, res, next) => {
  try {
    const { genre, country } = req.query;
    const params = [];
    const conditions = ['c.centroid IS NOT NULL'];

    if (genre) {
      params.push(`%${genre}%`);
      conditions.push(`EXISTS (
        SELECT 1 FROM artist_genres ag2
        JOIN genres g2 ON g2.id = ag2.genre_id
        WHERE ag2.artist_id = a.id AND g2.name ILIKE $${params.length}
      )`);
    }

    if (country) {
      params.push(country.toUpperCase());
      conditions.push(`c.iso_alpha2 = $${params.length}`);
    }

    const result = await query(
      `SELECT a.id, a.name, a.image_url, a.mb_score,
              c.iso_alpha2, c.name AS country_name,
              COALESCE(
                json_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL),
                '[]'
              ) AS genres,
              ST_AsGeoJSON(
                ST_SetSRID(
                  ST_MakePoint(
                    ST_X(c.centroid) + ((a.id % 7) - 3) * 0.35,
                    ST_Y(c.centroid) + ((floor(a.id / 7) % 5) - 2) * 0.25
                  ),
                  4326
                )
              )::json AS geometry
       FROM artists a
       JOIN countries c ON c.id = a.country_id
       LEFT JOIN artist_genres ag ON ag.artist_id = a.id
       LEFT JOIN genres g ON g.id = ag.genre_id
       WHERE ${conditions.join(' AND ')}
       GROUP BY a.id, c.iso_alpha2, c.name, c.centroid
       ORDER BY a.mb_score DESC NULLS LAST`,
      params
    );

    const features = result.rows.map((row) => ({
      type: 'Feature',
      properties: {
        id: row.id,
        name: row.name,
        image_url: row.image_url,
        iso2: row.iso_alpha2,
        country_name: row.country_name,
        genres: row.genres,
      },
      geometry: row.geometry,
    }));

    res.json({ type: 'FeatureCollection', features });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { q, genre, country, sort = 'popular', page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const params = [];
    const conditions = [];

    let sql = `
      SELECT a.id, a.mbid, a.name, a.artist_type, a.formed_year, a.image_url, a.mb_score,
             c.iso_alpha2, c.name AS country_name,
             COALESCE(
               json_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL),
               '[]'
             ) AS genres
      FROM artists a
      LEFT JOIN countries c ON c.id = a.country_id
      LEFT JOIN artist_genres ag ON ag.artist_id = a.id
      LEFT JOIN genres g ON g.id = ag.genre_id
    `;

    if (genre) {
      params.push(genre);
      conditions.push(`EXISTS (
        SELECT 1 FROM artist_genres ag2
        JOIN genres g2 ON g2.id = ag2.genre_id
        WHERE ag2.artist_id = a.id AND g2.name ILIKE $${params.length}
      )`);
    }

    if (country) {
      params.push(country.toUpperCase());
      conditions.push(`c.iso_alpha2 = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`a.name ILIKE $${params.length}`);
    }

    if (conditions.length) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    const orderBy =
      sort === 'name'
        ? 'a.name ASC'
        : 'a.mb_score DESC NULLS LAST, a.name ASC';

    sql += ` GROUP BY a.id, c.iso_alpha2, c.name
             ORDER BY ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), offset);

    const result = await query(sql, params);
    res.json({ artists: result.rows, page: Number(page), limit: Number(limit) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT a.id, a.mbid, a.name, a.sort_name, a.artist_type,
              a.formed_year, a.disbanded_year, a.mb_last_synced,
              a.image_url, a.mb_score, a.disambiguation,
              c.iso_alpha2, c.name AS country_name,
              COALESCE(
                (SELECT json_agg(g.name ORDER BY g.name)
                 FROM artist_genres ag
                 JOIN genres g ON g.id = ag.genre_id
                 WHERE ag.artist_id = a.id), '[]'
              ) AS genres
       FROM artists a
       LEFT JOIN countries c ON c.id = a.country_id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Artist not found' });
    }

    const artist = result.rows[0];

    const [releases, recordings] = await Promise.all([
      query(
        `SELECT id, mbid, title, release_date, release_type, cover_url
         FROM releases WHERE artist_id = $1
         ORDER BY release_date DESC NULLS LAST, title`,
        [req.params.id]
      ),
      query(
        `SELECT id, mbid, title, length_ms
         FROM recordings WHERE artist_id = $1
         ORDER BY title LIMIT 20`,
        [req.params.id]
      ),
    ]);

    res.json({
      ...artist,
      releases: releases.rows,
      recordings: recordings.rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
