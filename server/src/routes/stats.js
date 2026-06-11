import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [countries, artists, genres, syncs] = await Promise.all([
      query(
        'SELECT COUNT(DISTINCT country_id)::int AS count FROM artists WHERE country_id IS NOT NULL'
      ),
      query('SELECT COUNT(*)::int AS count FROM artists'),
      query('SELECT COUNT(*)::int AS count FROM genres'),
      query(
        `SELECT source, entity_type, records_fetched, records_upserted,
                status, started_at, finished_at
         FROM sync_log ORDER BY started_at DESC LIMIT 10`
      ),
    ]);

    const byCountry = await query(
      `SELECT c.iso_alpha2, c.name, COUNT(a.id)::int AS artist_count
       FROM countries c
       JOIN artists a ON a.country_id = c.id
       GROUP BY c.id
       ORDER BY artist_count DESC`
    );

    res.json({
      totals: {
        countries: countries.rows[0].count,
        artists: artists.rows[0].count,
        genres: genres.rows[0].count,
      },
      artists_by_country: byCountry.rows,
      recent_syncs: syncs.rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
