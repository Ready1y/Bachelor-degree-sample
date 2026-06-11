import { Router } from 'express';
import countriesRouter from './countries.js';
import artistsRouter from './artists.js';
import spatialRouter from './spatial.js';
import statsRouter from './stats.js';
import genresRouter from './genres.js';
import toursRouter from './tours.js';
import albumsRouter from './albums.js';

const router = Router();

router.use('/countries', countriesRouter);
router.use('/artists', artistsRouter);
router.use('/spatial', spatialRouter);
router.use('/stats', statsRouter);
router.use('/genres', genresRouter);
router.use('/tours', toursRouter);
router.use('/albums', albumsRouter);

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;
