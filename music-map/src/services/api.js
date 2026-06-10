const API_BASE = '/api/v1';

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
  getCountryGeoJSON: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/countries/geojson${query ? `?${query}` : ''}`);
  },
  getCountry: (iso2) => request(`/countries/${iso2}`),
  getCountryArtists: (iso2, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/countries/${iso2}/artists${query ? `?${query}` : ''}`);
  },
  getArtistGeoJSON: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/artists/geojson${query ? `?${query}` : ''}`);
  },
  getGenres: () => request('/genres'),
  searchArtists: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/artists${query ? `?${query}` : ''}`);
  },
  getArtist: (id) => request(`/artists/${id}`),
  reverseGeocode: (lat, lng) => request(`/spatial/reverse?lat=${lat}&lng=${lng}`),
  searchBbox: (bbox) =>
    request('/spatial/bbox', {
      method: 'POST',
      body: JSON.stringify(bbox),
    }),
  getStats: () => request('/stats'),
};
