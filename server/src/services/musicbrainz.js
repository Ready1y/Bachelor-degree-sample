import { config } from '../config.js';

const MB_BASE = 'https://musicbrainz.org/ws/2';
const CAA_BASE = 'https://coverartarchive.org';
const RATE_LIMIT_MS = 1100;

let lastRequestAt = 0;

async function mbFetch(path, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const now = Date.now();
    const wait = RATE_LIMIT_MS - (now - lastRequestAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequestAt = Date.now();

    try {
      const response = await fetch(`${MB_BASE}${path}`, {
        headers: {
          'User-Agent': config.musicbrainzUserAgent,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`MusicBrainz ${response.status}: ${path}`);
      }
      return response.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

async function caaFetch(path) {
  const now = Date.now();
  const wait = RATE_LIMIT_MS - (now - lastRequestAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt = Date.now();

  const response = await fetch(`${CAA_BASE}${path}`, {
    headers: { 'User-Agent': config.musicbrainzUserAgent },
  });
  if (!response.ok) return null;
  return response.json();
}

export async function findAreaMbid(areaName) {
  const data = await mbFetch(
    `/area?query=${encodeURIComponent(areaName)}&fmt=json&limit=5`
  );
  const area = data.areas?.find(
    (a) =>
      a.name?.toLowerCase() === areaName.toLowerCase() ||
      a['sort-name']?.toLowerCase() === areaName.toLowerCase()
  );
  return area?.id || data.areas?.[0]?.id || null;
}

/** Search artists by country ISO code, ranked by MusicBrainz relevance score */
export async function searchPopularArtists(countryIso2, areaName, limit = 30) {
  const queries = [
    `country:${countryIso2} AND (type:group OR type:person)`,
    `area:"${areaName}" AND (type:group OR type:person)`,
  ];

  for (const q of queries) {
    const data = await mbFetch(
      `/artist?query=${encodeURIComponent(q)}&fmt=json&limit=100`
    );
    const artists = (data.artists || [])
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, limit);
    if (artists.length > 0) return artists;
  }

  return [];
}

/** Fallback: browse artists by area MBID when search returns nothing */
export async function browseArtistsByArea(areaMbid, limit = 100) {
  const data = await mbFetch(`/artist?area=${areaMbid}&fmt=json&limit=${limit}`);
  return data.artists || [];
}

export async function fetchArtistDetails(mbid) {
  return mbFetch(
    `/artist/${mbid}?inc=tags+release-groups+url-rels&fmt=json`
  );
}

export async function fetchArtistRecordings(mbid, limit = 8) {
  const data = await mbFetch(
    `/recording?artist=${mbid}&fmt=json&limit=${limit}`
  );
  return data.recordings || [];
}

export function extractGenres(artist, max = 8) {
  return (artist.tags || [])
    .filter((t) => t.count >= 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((t) => t.name);
}

export function parseLifeSpan(artist) {
  const begin = artist['life-span']?.begin;
  const end = artist['life-span']?.end;
  return {
    formedYear: begin ? Number(begin.slice(0, 4)) : null,
    disbandedYear: end ? Number(end.slice(0, 4)) : null,
  };
}

export function extractImageUrl(artist) {
  for (const rel of artist.relations || []) {
    if (rel.type === 'image' && rel.url) return rel.url;
    if (rel.type === 'logo' && rel.url) return rel.url;
  }
  return null;
}

export async function getReleaseGroupCoverUrl(releaseGroupMbid) {
  if (!releaseGroupMbid) return null;
  try {
    const data = await caaFetch(`/release-group/${releaseGroupMbid}`);
    const front = data?.images?.find((img) => img.front) || data?.images?.[0];
    if (front?.thumbnails?.['250']) return front.thumbnails['250'];
    if (front?.image) return front.image;
  } catch {
    /* no cover */
  }
  return `https://coverartarchive.org/release-group/${releaseGroupMbid}/front-250`;
}

export function getTopReleaseGroups(artist, limit = 5) {
  return (artist['release-groups'] || [])
    .filter((rg) => rg['primary-type'] === 'Album' || rg['primary-type'] === 'EP')
    .sort((a, b) => {
      const dateA = a['first-release-date'] || '0000';
      const dateB = b['first-release-date'] || '0000';
      return dateB.localeCompare(dateA);
    })
    .slice(0, limit);
}
