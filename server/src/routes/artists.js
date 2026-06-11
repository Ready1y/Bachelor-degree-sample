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
                (SELECT json_agg(sub.name ORDER BY sub.name)
                 FROM (SELECT DISTINCT g2.name FROM artist_genres ag3
                       JOIN genres g2 ON g2.id = ag3.genre_id
                       WHERE ag3.artist_id = a.id) sub),
                '[]'::json
              ) AS genres,
              ST_AsGeoJSON(
                ST_SetSRID(
                  ST_MakePoint(
                    ST_X(c.centroid) + ((mod(a.id, 7) - 3) * 0.35),
                    ST_Y(c.centroid) + ((mod(a.id / 7, 5) - 2) * 0.25)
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
               (SELECT json_agg(sub.name ORDER BY sub.name)
                FROM (SELECT DISTINCT g2.name FROM artist_genres ag3
                      JOIN genres g2 ON g2.id = ag3.genre_id
                      WHERE ag3.artist_id = a.id) sub),
               '[]'::json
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
      const codes = country
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      params.push(codes);
      conditions.push(`c.iso_alpha2 = ANY($${params.length})`);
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
        `SELECT r.id, r.mbid, r.title, r.release_date, r.release_type, r.cover_url,
                (SELECT COUNT(*)::int FROM recordings rec WHERE rec.release_id = r.id) AS track_count
         FROM releases r WHERE r.artist_id = $1
         ORDER BY r.release_date DESC NULLS LAST, r.title`,
        [req.params.id]
      ),
      query(
        `SELECT id, mbid, title, length_ms, release_id, track_position
         FROM recordings WHERE artist_id = $1
         ORDER BY release_id NULLS LAST, track_position NULLS LAST, title`,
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

router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      sort_name,
      artist_type,
      country_iso2,
      formed_year,
      disbanded_year,
      image_url,
      disambiguation,
      genres = [],
      albums = [],
    } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ error: 'Band name is required' });
    }
    if (!country_iso2) {
      return res.status(400).json({ error: 'Country is required' });
    }

    const countryResult = await query(
      'SELECT id FROM countries WHERE iso_alpha2 = $1',
      [country_iso2.toUpperCase()]
    );
    const countryId = countryResult.rows[0]?.id;
    if (!countryId) {
      return res.status(400).json({ error: `Unknown country: ${country_iso2}` });
    }

    const duplicate = await query(
      'SELECT id FROM artists WHERE name = $1 AND country_id = $2',
      [name.trim(), countryId]
    );
    if (duplicate.rows[0]) {
      return res.status(409).json({ error: 'This band already exists for this country' });
    }

    const artistResult = await query(
      `INSERT INTO artists
         (name, sort_name, artist_type, country_id, formed_year, disbanded_year,
          image_url, disambiguation, mb_score, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, NOW())
       RETURNING id`,
      [
        name.trim(),
        sort_name?.trim() || null,
        artist_type || null,
        countryId,
        formed_year || null,
        disbanded_year || null,
        image_url?.trim() || null,
        disambiguation?.trim() || null,
      ]
    );
    const artistId = artistResult.rows[0].id;

    for (const genreName of genres.filter((g) => g?.trim())) {
      const genreResult = await query(
        `INSERT INTO genres (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [genreName.trim().toLowerCase()]
      );
      await query(
        `INSERT INTO artist_genres (artist_id, genre_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [artistId, genreResult.rows[0].id]
      );
    }

    for (const album of albums.filter((a) => a.title?.trim())) {
      const releaseResult = await query(
        `INSERT INTO releases (artist_id, title, release_date, release_type, cover_url)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          artistId,
          album.title.trim(),
          album.release_date || null,
          album.release_type || 'Album',
          album.cover_url?.trim() || null,
        ]
      );
      const releaseId = releaseResult.rows[0].id;

      const songs = (album.songs || []).filter((s) => s.title?.trim());
      for (let i = 0; i < songs.length; i++) {
        await query(
          `INSERT INTO recordings (artist_id, title, length_ms, release_id, track_position)
           VALUES ($1, $2, $3, $4, $5)`,
          [artistId, songs[i].title.trim(), songs[i].length_ms || null, releaseId, i + 1]
        );
      }
    }

    res.status(201).json({ id: artistId, name: name.trim() });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const artistId = Number(req.params.id);
    const {
      name,
      sort_name,
      artist_type,
      country_iso2,
      formed_year,
      disbanded_year,
      image_url,
      disambiguation,
      genres = [],
      albums = [],
    } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ error: 'Band name is required' });
    }

    const existing = await query('SELECT id FROM artists WHERE id = $1', [artistId]);
    if (!existing.rows[0]) {
      return res.status(404).json({ error: 'Artist not found' });
    }

    let countryId = null;
    if (country_iso2) {
      const countryResult = await query(
        'SELECT id FROM countries WHERE iso_alpha2 = $1',
        [country_iso2.toUpperCase()]
      );
      countryId = countryResult.rows[0]?.id;
      if (!countryId) {
        return res.status(400).json({ error: `Unknown country: ${country_iso2}` });
      }
    }

    await query(
      `UPDATE artists SET
         name = $1, sort_name = $2, artist_type = $3, country_id = $4,
         formed_year = $5, disbanded_year = $6, image_url = $7, disambiguation = $8
       WHERE id = $9`,
      [
        name.trim(),
        sort_name?.trim() || null,
        artist_type || null,
        countryId,
        formed_year || null,
        disbanded_year || null,
        image_url?.trim() || null,
        disambiguation?.trim() || null,
        artistId,
      ]
    );

    await query('DELETE FROM artist_genres WHERE artist_id = $1', [artistId]);
    for (const genreName of genres.filter((g) => g?.trim())) {
      const genreResult = await query(
        `INSERT INTO genres (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [genreName.trim().toLowerCase()]
      );
      await query(
        `INSERT INTO artist_genres (artist_id, genre_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [artistId, genreResult.rows[0].id]
      );
    }

    const keptAlbumIds = albums.filter((a) => a.id).map((a) => Number(a.id));
    if (keptAlbumIds.length) {
      await query(
        `DELETE FROM releases WHERE artist_id = $1 AND id <> ALL($2)`,
        [artistId, keptAlbumIds]
      );
    } else {
      await query('DELETE FROM releases WHERE artist_id = $1', [artistId]);
    }

    for (const album of albums.filter((a) => a.title?.trim())) {
      let releaseId = album.id ? Number(album.id) : null;

      if (releaseId) {
        await query(
          `UPDATE releases SET title = $1, release_date = $2, release_type = $3, cover_url = $4
           WHERE id = $5 AND artist_id = $6`,
          [
            album.title.trim(),
            album.release_date || null,
            album.release_type || 'Album',
            album.cover_url?.trim() || null,
            releaseId,
            artistId,
          ]
        );
      } else {
        const releaseResult = await query(
          `INSERT INTO releases (artist_id, title, release_date, release_type, cover_url)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [
            artistId,
            album.title.trim(),
            album.release_date || null,
            album.release_type || 'Album',
            album.cover_url?.trim() || null,
          ]
        );
        releaseId = releaseResult.rows[0].id;
      }

      const songs = (album.songs || []).filter((s) => s.title?.trim());
      const keptSongIds = songs.filter((s) => s.id).map((s) => Number(s.id));
      if (keptSongIds.length) {
        await query(
          `DELETE FROM recordings WHERE release_id = $1 AND id <> ALL($2)`,
          [releaseId, keptSongIds]
        );
      } else {
        await query('DELETE FROM recordings WHERE release_id = $1', [releaseId]);
      }

      for (let i = 0; i < songs.length; i++) {
        const song = songs[i];
        if (song.id) {
          await query(
            `UPDATE recordings SET title = $1, length_ms = $2, track_position = $3
             WHERE id = $4 AND release_id = $5`,
            [song.title.trim(), song.length_ms || null, i + 1, Number(song.id), releaseId]
          );
        } else {
          await query(
            `INSERT INTO recordings (artist_id, title, length_ms, release_id, track_position)
             VALUES ($1, $2, $3, $4, $5)`,
            [artistId, song.title.trim(), song.length_ms || null, releaseId, i + 1]
          );
        }
      }
    }

    res.json({ id: artistId, name: name.trim() });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const artistId = Number(req.params.id);
    const result = await query(
      'DELETE FROM artists WHERE id = $1 RETURNING id, name',
      [artistId]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Artist not found' });
    }
    res.json({ deleted: true, ...result.rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
