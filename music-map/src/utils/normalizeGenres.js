export function normalizeGenres(genres) {
  if (!genres) return [];
  if (Array.isArray(genres)) return genres;
  if (typeof genres === 'string') {
    try {
      const parsed = JSON.parse(genres);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* not JSON */
    }
    return genres.split(',').map((g) => g.trim()).filter(Boolean);
  }
  return [];
}
