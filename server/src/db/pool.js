import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

if (!config.databaseUrl) {
  console.warn('DATABASE_URL is not set. Copy server/.env.example to server/.env');
}

export const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseUrl?.includes('supabase') || config.databaseUrl?.includes('neon')
    ? { rejectUnauthorized: false }
    : undefined,
});

export async function query(text, params) {
  return pool.query(text, params);
}
