import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import apiRouter from './routes/index.js';

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/v1', apiRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`API server running at http://localhost:${config.port}`);
  console.log(`Health check: http://localhost:${config.port}/api/v1/health`);
});
