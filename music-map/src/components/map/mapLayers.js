export const COUNTRY_SOURCE = 'countries-choropleth';
export const COUNTRY_FILL = 'countries-fill';
export const COUNTRY_OUTLINE = 'countries-outline';
export const TOURS_SOURCE = 'tour-routes';
export const TOUR_LINE_LAYER = 'tour-lines';
export const TOUR_ARROW_LAYER = 'tour-arrows';
export const TOUR_STOP_LAYER = 'tour-stops';
export const TOUR_STOP_NUMBER_LAYER = 'tour-stop-numbers';
export const DRAW_SOURCE = 'draw-region';
export const DRAW_LINE_LAYER = 'draw-region-line';
export const DRAW_FILL_LAYER = 'draw-region-fill';

export function buildChoroplethFillColor(features, genreActive) {
  const counts = features.map((f) => Number(f.properties.artist_count) || 0);
  const max = counts.length ? Math.max(...counts) : 0;

  if (max <= 0) {
    return genreActive ? '#1a1f3a' : '#1a1f3a';
  }
  if (max === 1) {
    return ['interpolate', ['linear'], ['get', 'artist_count'], 0, '#1a1f3a', 1, '#4d7ab8'];
  }
  return [
    'interpolate',
    ['linear'],
    ['get', 'artist_count'],
    0,
    '#1a1f3a',
    1,
    '#2e4a78',
    max,
    '#4d7ab8',
  ];
}

export function buildFillOpacity(selectedIso2, genreActive) {
  if (genreActive) {
    return [
      'case',
      ['==', ['get', 'artist_count'], 0],
      0.06,
      ['==', ['get', 'iso2'], selectedIso2 || ''],
      0.75,
      0.5,
    ];
  }
  return [
    'case',
    ['==', ['get', 'iso2'], selectedIso2 || ''],
    0.7,
    0.4,
  ];
}

export function addTourLayers(map) {
  if (map.getSource(TOURS_SOURCE)) return;

  map.addSource(TOURS_SOURCE, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });

  map.addLayer({
    id: TOUR_LINE_LAYER,
    type: 'line',
    source: TOURS_SOURCE,
    filter: ['==', ['get', 'type'], 'route'],
    layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#f5c542',
      'line-width': 3,
      'line-opacity': 0.9,
    },
  });

  map.addLayer({
    id: TOUR_ARROW_LAYER,
    type: 'symbol',
    source: TOURS_SOURCE,
    filter: ['==', ['get', 'type'], 'route'],
    layout: {
      visibility: 'none',
      'symbol-placement': 'line',
      'symbol-spacing': 80,
      'text-field': '▶',
      'text-size': 14,
      'text-keep-upright': false,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': '#f5c542',
      'text-halo-color': '#1a1f2e',
      'text-halo-width': 1.5,
    },
  });

  map.addLayer({
    id: TOUR_STOP_LAYER,
    type: 'circle',
    source: TOURS_SOURCE,
    filter: ['==', ['get', 'type'], 'stop'],
    layout: { visibility: 'none' },
    paint: {
      'circle-color': '#f5c542',
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['coalesce', ['get', 'crowd_size'], 0],
        0, 9,
        5000, 10,
        20000, 12,
        50000, 15,
        80000, 19,
        150000, 24,
      ],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#1a1f2e',
      'circle-opacity': 0.92,
    },
  });

  map.addLayer({
    id: TOUR_STOP_NUMBER_LAYER,
    type: 'symbol',
    source: TOURS_SOURCE,
    filter: ['==', ['get', 'type'], 'stop'],
    layout: {
      visibility: 'none',
      'text-field': ['to-string', ['get', 'stop_order']],
      'text-size': 11,
      'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#1a1f2e' },
  });
}

export function setTourLayersVisible(map, visible) {
  const v = visible ? 'visible' : 'none';
  for (const id of [
    TOUR_LINE_LAYER,
    TOUR_ARROW_LAYER,
    TOUR_STOP_LAYER,
    TOUR_STOP_NUMBER_LAYER,
  ]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v);
  }
}

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

export function addDrawLayers(map) {
  if (map.getSource(DRAW_SOURCE)) return;

  map.addSource(DRAW_SOURCE, { type: 'geojson', data: EMPTY_FC });

  map.addLayer({
    id: DRAW_FILL_LAYER,
    type: 'fill',
    source: DRAW_SOURCE,
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: {
      'fill-color': '#f5c542',
      'fill-opacity': 0.12,
    },
  });

  map.addLayer({
    id: DRAW_LINE_LAYER,
    type: 'line',
    source: DRAW_SOURCE,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#f5c542',
      'line-width': 2.5,
      'line-dasharray': [1.5, 1.5],
    },
  });
}

export function updateDrawPath(map, points) {
  const source = map.getSource(DRAW_SOURCE);
  if (!source) return;

  if (!points || points.length < 2) {
    source.setData(EMPTY_FC);
    return;
  }

  const geometry =
    points.length >= 3
      ? { type: 'Polygon', coordinates: [[...points, points[0]]] }
      : { type: 'LineString', coordinates: points };

  source.setData({
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry }],
  });
}
