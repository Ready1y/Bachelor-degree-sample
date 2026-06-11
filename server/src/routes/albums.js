import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/:id', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT r.id, r.mbid, r.title, r.release_date, r.release_type, r.cover_url,
              a.id AS artist_id, a.name AS artist_name, a.image_url AS artist_image,
              c.name AS country_name
       FROM releases r
       JOIN artists a ON a.id = r.artist_id
       LEFT JOIN countries c ON c.id = a.country_id
       WHERE r.id = $1`,
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Album not found' });
    }

    const tracks = await query(
      `SELECT id, mbid, title, length_ms, track_position
       FROM recordings
       WHERE release_id = $1
       ORDER BY track_position NULLS LAST, title`,
      [req.params.id]
    );

    res.json({ ...result.rows[0], tracks: tracks.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
