import { pool, query } from '../db/pool.js';
import { config } from '../config.js';

const MB_BASE = 'https://musicbrainz.org/ws/2';
const RATE_LIMIT_MS = 1100;
let lastRequestAt = 0;

async function mbFetch(path, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const wait = RATE_LIMIT_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequestAt = Date.now();

    try {
      const response = await fetch(`${MB_BASE}${path}`, {
        headers: {
          'User-Agent': config.musicbrainzUserAgent,
          Accept: 'application/json',
        },
      });
      if (!response.ok) throw new Error(`MB ${response.status}`);
      return response.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

async function syncReleaseTracklist(release) {
  const rg = await mbFetch(
    `/release-group/${release.mbid}?inc=releases&fmt=json`
  );
  const releases = rg.releases || [];
  const official =
    releases.find((r) => r.status === 'Official') || releases[0];
  if (!official) return 0;

  const rel = await mbFetch(
    `/release/${official.id}?inc=recordings&fmt=json`
  );

  let inserted = 0;
  for (const medium of rel.media || []) {
    for (const track of medium.tracks || []) {
      const rec = track.recording || {};
      if (!rec.id || !rec.title) continue;
      await query(
        `INSERT INTO recordings (artist_id, mbid, title, length_ms, release_id, track_position)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (mbid) DO UPDATE SET
           title = EXCLUDED.title,
           length_ms = COALESCE(EXCLUDED.length_ms, recordings.length_ms),
           release_id = EXCLUDED.release_id,
           track_position = EXCLUDED.track_position`,
        [
          release.artist_id,
          rec.id,
          rec.title.slice(0, 512),
          rec.length || track.length || null,
          release.id,
          track.position || null,
        ]
      );
      inserted++;
    }
  }
  return inserted;
}

async function run() {
  const releases = await query(
    `SELECT r.id, r.mbid, r.title, r.artist_id, a.name AS artist_name
     FROM releases r
     JOIN artists a ON a.id = r.artist_id
     WHERE r.mbid IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM recordings rec WHERE rec.release_id = r.id)
     ORDER BY a.mb_score DESC NULLS LAST, r.id`
  );

  console.log(`Syncing tracklists for ${releases.rows.length} albums (~${Math.round((releases.rows.length * 2.2) / 60)} min)...\n`);

  let done = 0;
  let failed = 0;
  for (const release of releases.rows) {
    try {
      const n = await syncReleaseTracklist(release);
      done++;
      console.log(`  ✓ [${done}/${releases.rows.length}] ${release.artist_name} — ${release.title} (${n} tracks)`);
    } catch (err) {
      failed++;
      console.warn(`  ✗ ${release.artist_name} — ${release.title}: ${err.message}`);
    }
  }

  const cleanup = await query(
    `DELETE FROM recordings
     WHERE release_id IS NULL
       AND mbid IS NOT NULL
       AND artist_id IN (SELECT DISTINCT artist_id FROM recordings WHERE release_id IS NOT NULL)`
  );

  console.log(`\nDone: ${done} albums synced, ${failed} failed, ${cleanup.rowCount} stale recordings removed.`);
  await pool.end();
}

run().catch((err) => {
  console.error('Tracklist sync failed:', err.message);
  process.exit(1);
});
