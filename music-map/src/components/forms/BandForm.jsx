import { useEffect, useState } from 'react';
import { api } from '../../services/api';

const EMPTY_SONG = { id: null, title: '', length: '' };
const EMPTY_ALBUM = {
  id: null,
  title: '',
  release_date: '',
  release_type: 'Album',
  cover_url: '',
  songs: [{ ...EMPTY_SONG }],
};

export function lengthToMs(value) {
  if (!value?.trim()) return null;
  const parts = value.trim().split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 1) return parts[0] * 1000;
  return null;
}

export function msToLength(ms) {
  if (!ms) return '';
  const min = Math.floor(ms / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function artistToFormState(artist) {
  const songsByRelease = new Map();
  for (const rec of artist.recordings || []) {
    if (!rec.release_id) continue;
    if (!songsByRelease.has(rec.release_id)) songsByRelease.set(rec.release_id, []);
    songsByRelease.get(rec.release_id).push({
      id: rec.id,
      title: rec.title,
      length: msToLength(rec.length_ms),
    });
  }

  return {
    band: {
      name: artist.name || '',
      sort_name: artist.sort_name || '',
      artist_type: artist.artist_type || 'Group',
      country_iso2: artist.iso_alpha2 || '',
      formed_year: artist.formed_year || '',
      disbanded_year: artist.disbanded_year || '',
      image_url:
        artist.image_url && artist.image_url.startsWith('http')
          ? artist.image_url
          : '',
      disambiguation: artist.disambiguation || '',
      genres: (Array.isArray(artist.genres) ? artist.genres : []).join(', '),
    },
    albums: (artist.releases || []).map((r) => ({
      id: r.id,
      title: r.title || '',
      release_date: r.release_date ? String(r.release_date).slice(0, 10) : '',
      release_type: r.release_type || 'Album',
      cover_url: r.cover_url || '',
      songs: songsByRelease.get(r.id) || [],
    })),
  };
}

function BandForm({ initial, submitLabel, onSubmit, submitting }) {
  const [countries, setCountries] = useState([]);
  const [band, setBand] = useState(
    initial?.band || {
      name: '',
      sort_name: '',
      artist_type: 'Group',
      country_iso2: '',
      formed_year: '',
      disbanded_year: '',
      image_url: '',
      disambiguation: '',
      genres: '',
    }
  );
  const [albums, setAlbums] = useState(initial?.albums || []);

  useEffect(() => {
    api.getCountries().then(setCountries).catch(() => {});
  }, []);

  const setBandField = (field, value) =>
    setBand((b) => ({ ...b, [field]: value }));

  const setAlbumField = (i, field, value) =>
    setAlbums((list) =>
      list.map((a, idx) => (idx === i ? { ...a, [field]: value } : a))
    );

  const setSongField = (ai, si, field, value) =>
    setAlbums((list) =>
      list.map((a, idx) =>
        idx === ai
          ? {
              ...a,
              songs: a.songs.map((s, sidx) =>
                sidx === si ? { ...s, [field]: value } : s
              ),
            }
          : a
      )
    );

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...band,
      formed_year: band.formed_year ? Number(band.formed_year) : null,
      disbanded_year: band.disbanded_year ? Number(band.disbanded_year) : null,
      genres: band.genres
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean),
      albums: albums
        .filter((a) => a.title.trim())
        .map((a) => ({
          id: a.id || null,
          title: a.title,
          release_date: a.release_date || null,
          release_type: a.release_type,
          cover_url: a.cover_url || null,
          songs: a.songs
            .filter((s) => s.title.trim())
            .map((s) => ({
              id: s.id || null,
              title: s.title,
              length_ms: lengthToMs(s.length),
            })),
        })),
    };
    onSubmit(payload);
  };

  return (
    <form className="add-form" onSubmit={handleSubmit}>
      <section className="add-section">
        <h2>Band info</h2>
        <div className="add-grid">
          <label>
            Name *
            <input
              required
              value={band.name}
              onChange={(e) => setBandField('name', e.target.value)}
              placeholder="e.g. Okean Elzy"
            />
          </label>
          <label>
            Sort name
            <input
              value={band.sort_name}
              onChange={(e) => setBandField('sort_name', e.target.value)}
            />
          </label>
          <label>
            Type
            <select
              value={band.artist_type}
              onChange={(e) => setBandField('artist_type', e.target.value)}
            >
              <option value="Group">Group</option>
              <option value="Person">Person</option>
              <option value="Orchestra">Orchestra</option>
              <option value="Choir">Choir</option>
            </select>
          </label>
          <label>
            Country *
            <select
              required
              value={band.country_iso2}
              onChange={(e) => setBandField('country_iso2', e.target.value)}
            >
              <option value="">Select country...</option>
              {countries.map((c) => (
                <option key={c.iso_alpha2} value={c.iso_alpha2}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Formed year
            <input
              type="number"
              min="1000"
              max="2100"
              value={band.formed_year}
              onChange={(e) => setBandField('formed_year', e.target.value)}
            />
          </label>
          <label>
            Disbanded year
            <input
              type="number"
              min="1000"
              max="2100"
              value={band.disbanded_year}
              onChange={(e) => setBandField('disbanded_year', e.target.value)}
              placeholder="leave empty if active"
            />
          </label>
          <label className="add-grid-wide">
            Image URL
            <input
              type="url"
              value={band.image_url}
              onChange={(e) => setBandField('image_url', e.target.value)}
              placeholder="https://..."
            />
          </label>
          <label className="add-grid-wide">
            Genres (comma-separated)
            <input
              value={band.genres}
              onChange={(e) => setBandField('genres', e.target.value)}
              placeholder="rock, alternative rock, indie"
            />
          </label>
          <label className="add-grid-wide">
            Description / disambiguation
            <input
              value={band.disambiguation}
              onChange={(e) => setBandField('disambiguation', e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="add-section">
        <div className="add-section-head">
          <h2>Albums</h2>
          <button
            type="button"
            className="add-small-btn"
            onClick={() =>
              setAlbums((list) => [...list, structuredClone(EMPTY_ALBUM)])
            }
          >
            + Add album
          </button>
        </div>

        {albums.length === 0 && (
          <p className="add-muted">No albums yet — optional.</p>
        )}

        {albums.map((album, ai) => (
          <div key={album.id ?? `new-${ai}`} className="album-form">
            <div className="album-form-head">
              <strong>{album.title || `Album ${ai + 1}`}</strong>
              <button
                type="button"
                className="add-remove-btn"
                onClick={() =>
                  setAlbums((list) => list.filter((_, i) => i !== ai))
                }
              >
                Remove album
              </button>
            </div>
            <div className="add-grid">
              <label>
                Title *
                <input
                  value={album.title}
                  onChange={(e) => setAlbumField(ai, 'title', e.target.value)}
                />
              </label>
              <label>
                Release date
                <input
                  type="date"
                  value={album.release_date}
                  onChange={(e) =>
                    setAlbumField(ai, 'release_date', e.target.value)
                  }
                />
              </label>
              <label>
                Type
                <select
                  value={album.release_type}
                  onChange={(e) =>
                    setAlbumField(ai, 'release_type', e.target.value)
                  }
                >
                  <option value="Album">Album</option>
                  <option value="EP">EP</option>
                  <option value="Single">Single</option>
                  <option value="Live">Live</option>
                  <option value="Compilation">Compilation</option>
                </select>
              </label>
              <label>
                Cover URL
                <input
                  type="url"
                  value={album.cover_url}
                  onChange={(e) =>
                    setAlbumField(ai, 'cover_url', e.target.value)
                  }
                  placeholder="https://..."
                />
              </label>
            </div>

            <div className="songs-form">
              <div className="add-section-head">
                <h3>Songs ({album.songs.length})</h3>
                <button
                  type="button"
                  className="add-small-btn"
                  onClick={() =>
                    setAlbums((list) =>
                      list.map((a, i) =>
                        i === ai
                          ? { ...a, songs: [...a.songs, { ...EMPTY_SONG }] }
                          : a
                      )
                    )
                  }
                >
                  + Add song
                </button>
              </div>
              {album.songs.map((song, si) => (
                <div key={song.id ?? `new-${si}`} className="song-row">
                  <span className="song-row-num">{si + 1}.</span>
                  <input
                    value={song.title}
                    onChange={(e) =>
                      setSongField(ai, si, 'title', e.target.value)
                    }
                    placeholder="Song title"
                  />
                  <input
                    className="song-row-length"
                    value={song.length}
                    onChange={(e) =>
                      setSongField(ai, si, 'length', e.target.value)
                    }
                    placeholder="mm:ss"
                  />
                  <button
                    type="button"
                    className="add-remove-btn"
                    onClick={() =>
                      setAlbums((list) =>
                        list.map((a, i) =>
                          i === ai
                            ? { ...a, songs: a.songs.filter((_, s) => s !== si) }
                            : a
                        )
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <button type="submit" className="add-submit" disabled={submitting}>
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}

export default BandForm;
