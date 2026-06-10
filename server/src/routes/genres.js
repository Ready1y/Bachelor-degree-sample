import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT g.name, COUNT(ag.artist_id)::int AS artist_count
       FROM genres g
       JOIN artist_genres ag ON ag.genre_id = g.id
       GROUP BY g.id
       ORDER BY artist_count DESC, g.name`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

export default router;
