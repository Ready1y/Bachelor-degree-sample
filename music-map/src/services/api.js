const API_BASE = '/api/v1';

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, String(value));
    }
  }
  const str = query.toString();
  return str ? `?${str}` : '';
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || `API error ${response.status}`);
  }

  return response.json();
}

export const api = {
  getCountries: () => request('/countries'),
  getCountryGeoJSON: (params = {}) =>
    request(`/countries/geojson${buildQuery(params)}`),
  getCountry: (iso2) => request(`/countries/${iso2}`),
  getCountryArtists: (iso2, params = {}) =>
    request(`/countries/${iso2}/artists${buildQuery(params)}`),
  getArtistGeoJSON: (params = {}) =>
    request(`/artists/geojson${buildQuery(params)}`),
  getGenres: () => request('/genres'),
  searchArtists: (params = {}) => request(`/artists${buildQuery(params)}`),
  getArtist: (id) => request(`/artists/${id}`),
  createArtist: (data) =>
    request('/artists', { method: 'POST', body: JSON.stringify(data) }),
  updateArtist: (id, data) =>
    request(`/artists/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  getAlbum: (id) => request(`/albums/${id}`),
  getTours: () => request('/tours'),
  getTour: (id) => request(`/tours/${id}`),
  getToursGeoJSON: (params = {}) =>
    request(`/tours/geojson${buildQuery(params)}`),
  getArtistTours: (artistId) => request(`/tours/artist/${artistId}`),
  createTour: (data) =>
    request('/tours', { method: 'POST', body: JSON.stringify(data) }),
  updateTour: (id, data) =>
    request(`/tours/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  reverseGeocode: (lat, lng) => request(`/spatial/reverse?lat=${lat}&lng=${lng}`),
  searchBbox: (bbox) =>
    request('/spatial/bbox', {
      method: 'POST',
      body: JSON.stringify(bbox),
    }),
  getBboxCountries: (bbox) =>
    request('/spatial/bbox-countries', {
      method: 'POST',
      body: JSON.stringify(bbox),
    }),
  deleteArtist: (id) =>
    request(`/artists/${id}`, { method: 'DELETE' }),
  getPolygonCountries: (polygon) =>
    request('/spatial/polygon-countries', {
      method: 'POST',
      body: JSON.stringify(polygon),
    }),
  getStats: () => request('/stats'),
};
