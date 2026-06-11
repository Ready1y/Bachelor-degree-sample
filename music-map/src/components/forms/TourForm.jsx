import { useEffect, useState } from 'react';
import { api } from '../../services/api';

const EMPTY_STOP = {
  id: null,
  city: '',
  venue: '',
  date: '',
  country_iso2: '',
  crowd_size: '',
  lng: null,
  lat: null,
};

export function tourToFormState(tour) {
  return {
    tour: {
      artist_id: String(tour.artist_id),
      tour_name: tour.tour_name || '',
      tour_year: tour.tour_year || '',
      description: tour.description || '',
    },
    stops: (tour.stops || []).map((s) => ({
      id: s.id,
      city: s.city_name || '',
      venue: s.venue_name || '',
      date: s.event_date ? String(s.event_date).slice(0, 10) : '',
      country_iso2: s.country_iso2 || '',
      crowd_size: s.crowd_size != null ? String(s.crowd_size) : '',
      lng: s.lng,
      lat: s.lat,
    })),
  };
}

function TourForm({ initial, submitLabel, onSubmit, submitting, lockArtist }) {
  const [countries, setCountries] = useState([]);
  const [artists, setArtists] = useState([]);
  const [tour, setTour] = useState(
    initial?.tour || { artist_id: '', tour_name: '', tour_year: '', description: '' }
  );
  const [stops, setStops] = useState(
    initial?.stops?.length ? initial.stops : [{ ...EMPTY_STOP }, { ...EMPTY_STOP }]
  );

  useEffect(() => {
    api.getCountries().then(setCountries).catch(() => {});
    api
      .searchArtists({ limit: 500, sort: 'name' })
      .then((data) => setArtists(data.artists || []))
      .catch(() => {});
  }, []);

  const setStopField = (i, field, value) =>
    setStops((list) =>
      list.map((s, idx) => {
        if (idx !== i) return s;
        const next = { ...s, [field]: value };
        if (field === 'city') {
          next.lng = null;
          next.lat = null;
        }
        return next;
      })
    );

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      artist_id: Number(tour.artist_id),
      tour_name: tour.tour_name,
      tour_year: tour.tour_year ? Number(tour.tour_year) : null,
      description: tour.description || null,
      stops: stops.filter((s) => s.city.trim()),
    });
  };

  return (
    <form className="add-form" onSubmit={handleSubmit}>
      <section className="add-section">
        <h2>Tour info</h2>
        <div className="add-grid">
          <label>
            Band *
            <select
              required
              value={tour.artist_id}
              onChange={(e) => setTour((t) => ({ ...t, artist_id: e.target.value }))}
              disabled={lockArtist}
            >
              <option value="">Select band...</option>
              {artists.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} {a.country_name ? `(${a.country_name})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tour name *
            <input
              required
              value={tour.tour_name}
              onChange={(e) => setTour((t) => ({ ...t, tour_name: e.target.value }))}
              placeholder="World Tour 2026"
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="1900"
              max="2100"
              value={tour.tour_year}
              onChange={(e) => setTour((t) => ({ ...t, tour_year: e.target.value }))}
            />
          </label>
          <label className="add-grid-wide">
            Description
            <input
              value={tour.description}
              onChange={(e) => setTour((t) => ({ ...t, description: e.target.value }))}
            />
          </label>
        </div>
      </section>

      <section className="add-section">
        <div className="add-section-head">
          <h2>Stops (in order)</h2>
          <button
            type="button"
            className="add-small-btn"
            onClick={() => setStops((list) => [...list, { ...EMPTY_STOP }])}
          >
            + Add stop
          </button>
        </div>
        <p className="add-muted">
          Coordinates are resolved automatically from the city name. Minimum 2 stops.
          Crowd size controls how big the city point looks on the map.
        </p>

        {stops.map((stop, i) => (
          <div key={stop.id ?? `new-${i}`} className="stop-row">
            <span className="song-row-num">{i + 1}.</span>
            <input
              value={stop.city}
              onChange={(e) => setStopField(i, 'city', e.target.value)}
              placeholder="City *"
            />
            <input
              value={stop.venue}
              onChange={(e) => setStopField(i, 'venue', e.target.value)}
              placeholder="Venue"
            />
            <input
              type="date"
              value={stop.date}
              onChange={(e) => setStopField(i, 'date', e.target.value)}
            />
            <select
              value={stop.country_iso2}
              onChange={(e) => setStopField(i, 'country_iso2', e.target.value)}
              aria-label="Stop country"
            >
              <option value="">Country</option>
              {countries.map((c) => (
                <option key={c.iso_alpha2} value={c.iso_alpha2}>
                  {c.iso_alpha2}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="100"
              value={stop.crowd_size}
              onChange={(e) => setStopField(i, 'crowd_size', e.target.value)}
              placeholder="Crowd"
              title="Expected / reported crowd size"
              className="stop-crowd-input"
            />
            <button
              type="button"
              className="add-remove-btn"
              onClick={() => setStops((list) => list.filter((_, s) => s !== i))}
              disabled={stops.length <= 2}
            >
              ×
            </button>
          </div>
        ))}
      </section>

      <button type="submit" className="add-submit" disabled={submitting}>
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}

export default TourForm;
