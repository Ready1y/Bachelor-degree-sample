import { fileURLToPath } from 'url';
import { query, pool } from '../db/pool.js';
import { MUSIC_COUNTRIES, ARTISTS_PER_COUNTRY, EXCLUDED_COUNTRIES } from '../config.js';
import {
  findAreaMbid,
  searchPopularArtists,
  browseArtistsByArea,
  fetchArtistDetails,
  fetchArtistRecordings,
  extractGenres,
  parseLifeSpan,
  extractImageUrl,
  getReleaseGroupCoverUrl,
  getTopReleaseGroups,
} from '../services/musicbrainz.js';

function parseReleaseDate(dateStr) {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  if (/^\d{4}-\d{2}$/.test(dateStr)) return `${dateStr}-01`;
  if (/^\d{4}$/.test(dateStr)) return `${dateStr}-01-01`;
  return null;
}

async function upsertArtistDetails(artistSummary, details, countryId) {
  await query(
    `DELETE FROM artists
     WHERE country_id = $1 AND LOWER(name) = LOWER($2) AND mbid IS NULL`,
    [countryId, details.name]
  );

  const { formedYear, disbandedYear } = parseLifeSpan(details);
  const genres = extractGenres(details, 8);
  let imageUrl = extractImageUrl(details);

  const result = await query(
    `INSERT INTO artists (
       mbid, name, sort_name, artist_type, country_id,
       formed_year, disbanded_year, mb_score, disambiguation,
       image_url, mb_last_synced
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())
     ON CONFLICT (mbid) DO UPDATE SET
       name = EXCLUDED.name,
       sort_name = EXCLUDED.sort_name,
       artist_type = EXCLUDED.artist_type,
       country_id = EXCLUDED.country_id,
       formed_year = EXCLUDED.formed_year,
       disbanded_year = EXCLUDED.disbanded_year,
       mb_score = EXCLUDED.mb_score,
       disambiguation = EXCLUDED.disambiguation,
       image_url = COALESCE(EXCLUDED.image_url, artists.image_url),
       mb_last_synced = NOW()
     RETURNING id`,
    [
      details.id,
      details.name,
      details['sort-name'] || details.name,
      details.type || null,
      countryId,
      formedYear,
      disbandedYear,
      artistSummary.score || 0,
      details.disambiguation || null,
      imageUrl,
    ]
  );

  const artistId = result.rows[0].id;

  await query('DELETE FROM artist_genres WHERE artist_id = $1', [artistId]);
  for (const genreName of genres) {
    const genreResult = await query(
      `INSERT INTO genres (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [genreName]
    );
    await query(
      `INSERT INTO artist_genres (artist_id, genre_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [artistId, genreResult.rows[0].id]
    );
  }

  await query('DELETE FROM releases WHERE artist_id = $1', [artistId]);
  const releaseGroups = getTopReleaseGroups(details, 5);
  for (const rg of releaseGroups) {
    const coverUrl = await getReleaseGroupCoverUrl(rg.id);
    if (!imageUrl && coverUrl) {
      imageUrl = coverUrl;
      await query('UPDATE artists SET image_url = $1 WHERE id = $2', [coverUrl, artistId]);
    }
    const releaseDate = parseReleaseDate(rg['first-release-date']);
    await query(
      `INSERT INTO releases (artist_id, mbid, title, release_date, release_type, cover_url)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (mbid) DO UPDATE SET
         title = EXCLUDED.title,
         release_date = EXCLUDED.release_date,
         cover_url = COALESCE(EXCLUDED.cover_url, releases.cover_url)`,
      [
        artistId,
        rg.id,
        rg.title,
        releaseDate || null,
        rg['primary-type'] || null,
        coverUrl,
      ]
    );
  }

  await query('DELETE FROM recordings WHERE artist_id = $1', [artistId]);
  const recordings = await fetchArtistRecordings(details.id, 8);
  for (const rec of recordings) {
    await query(
      `INSERT INTO recordings (artist_id, mbid, title, length_ms)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (mbid) DO UPDATE SET title = EXCLUDED.title, length_ms = EXCLUDED.length_ms`,
      [artistId, rec.id, rec.title, rec.length || null]
    );
  }

  return artistId;
}

async function syncCountry(country) {
  const logResult = await query(
    `INSERT INTO sync_log (source, entity_type, status)
     VALUES ('musicbrainz', $1, 'running') RETURNING id`,
    [country.iso2]
  );
  const logId = logResult.rows[0].id;
  let fetched = 0;
  let upserted = 0;
  const syncedMbids = [];

  try {
    let countryRow = await query(
      'SELECT id, mb_area_id FROM countries WHERE iso_alpha2 = $1',
      [country.iso2]
    );

    let countryId = countryRow.rows[0]?.id;
    if (!countryId) {
      console.warn(`Country ${country.iso2} missing from DB — run db:seed first`);
      return;
    }

    let areaMbid = countryRow.rows[0].mb_area_id;
    if (!areaMbid) {
      areaMbid = await findAreaMbid(country.mbArea);
      if (areaMbid) {
        await query('UPDATE countries SET mb_area_id = $1 WHERE id = $2', [
          areaMbid,
          countryId,
        ]);
      }
    }
    if (!areaMbid) throw new Error(`No MusicBrainz area for ${country.name}`);

    let candidates = await searchPopularArtists(
      country.iso2,
      country.mbArea,
      ARTISTS_PER_COUNTRY
    );

    if (candidates.length === 0) {
      const browsed = await browseArtistsByArea(areaMbid, 100);
      candidates = browsed
        .filter((a) => a.type === 'Group' || a.type === 'Person' || a.type === 'Orchestra')
        .slice(0, ARTISTS_PER_COUNTRY)
        .map((a) => ({ ...a, score: 0 }));
    }

    fetched = candidates.length;

    for (const summary of candidates) {
      try {
        const details = await fetchArtistDetails(summary.id);
        await upsertArtistDetails(summary, details, countryId);
        syncedMbids.push(summary.id);
        upserted++;
        process.stdout.write(`  · ${details.name}\r`);
      } catch (err) {
        console.warn(`  skip ${summary.name}: ${err.message}`);
      }
    }

    if (syncedMbids.length) {
      await query(
        `DELETE FROM artists
         WHERE country_id = $1
           AND mbid IS NOT NULL
           AND mbid NOT IN (${syncedMbids.map((_, i) => `$${i + 2}`).join(',')})`,
        [countryId, ...syncedMbids]
      );
    }

    await query(
      `UPDATE sync_log SET records_fetched=$1, records_upserted=$2,
       finished_at=NOW(), status='success' WHERE id=$3`,
      [fetched, upserted, logId]
    );
    console.log(`✓ ${country.name}: ${upserted} popular artists synced`);
  } catch (err) {
    await query(
      `UPDATE sync_log SET records_fetched=$1, records_upserted=$2,
       finished_at=NOW(), status='failed', error_msg=$3 WHERE id=$4`,
      [fetched, upserted, err.message, logId]
    );
    console.error(`✗ ${country.name}: ${err.message}`);
  }
}

export async function runSync(countries = MUSIC_COUNTRIES) {
  countries = countries.filter((c) => !EXCLUDED_COUNTRIES.includes(c.iso2));
  console.log(
    `Syncing top ${ARTISTS_PER_COUNTRY} artists for ${countries.length} countries...\n`
  );
  console.log('(Rate-limited ~1 req/sec — expect 30-60 minutes)\n');

  for (const country of countries) {
    await syncCountry(country);
  }

  console.log('\nSync complete.');
  await pool.end();
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  runSync().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
