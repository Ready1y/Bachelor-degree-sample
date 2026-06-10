export const COUNTRY_SOURCE = 'countries-choropleth';
export const COUNTRY_FILL = 'countries-fill';
export const COUNTRY_OUTLINE = 'countries-outline';
export const ARTISTS_SOURCE = 'artists-points';
export const CLUSTER_LAYER = 'artist-clusters';
export const CLUSTER_COUNT = 'artist-cluster-count';
export const UNCLUSTERED_LAYER = 'artist-unclustered';

export function buildChoroplethFillColor(features, genreActive) {
  const counts = features.map((f) => Number(f.properties.artist_count) || 0);
  const max = counts.length ? Math.max(...counts) : 0;

  if (max <= 0) {
    return genreActive ? '#1a1f3a' : '#1a1f3a';
  }
  if (max === 1) {
    return ['interpolate', ['linear'], ['get', 'artist_count'], 0, '#1a1f3a', 1, '#e85d4a'];
  }
  return [
    'interpolate',
    ['linear'],
    ['get', 'artist_count'],
    0,
    '#1a1f3a',
    1,
    '#c44d3d',
    max,
    '#e85d4a',
  ];
}

export function buildFillOpacity(selectedIso2, genreActive) {
  if (genreActive) {
    return [
      'case',
      ['==', ['get', 'artist_count'], 0],
      0.06,
      ['==', ['get', 'iso2'], selectedIso2 || ''],
      0.9,
      0.65,
    ];
  }
  return [
    'case',
    ['==', ['get', 'iso2'], selectedIso2 || ''],
    0.85,
    0.55,
  ];
}

export function addArtistClusterLayers(map) {
  if (map.getSource(ARTISTS_SOURCE)) return;

  map.addSource(ARTISTS_SOURCE, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: true,
    clusterMaxZoom: 10,
    clusterRadius: 45,
  });

  map.addLayer({
    id: CLUSTER_LAYER,
    type: 'circle',
    source: ARTISTS_SOURCE,
    filter: ['has', 'point_count'],
    layout: { visibility: 'none' },
    paint: {
      'circle-color': '#e85d4a',
      'circle-radius': ['step', ['get', 'point_count'], 18, 5, 24, 15, 30],
      'circle-opacity': 0.85,
      'circle-stroke-width': 2,
      'circle-stroke-color': '#fff',
    },
  });

  map.addLayer({
    id: CLUSTER_COUNT,
    type: 'symbol',
    source: ARTISTS_SOURCE,
    filter: ['has', 'point_count'],
    layout: {
      visibility: 'none',
      'text-field': ['get', 'point_count_abbreviated'],
      'text-size': 12,
    },
    paint: { 'text-color': '#fff' },
  });

  map.addLayer({
    id: UNCLUSTERED_LAYER,
    type: 'circle',
    source: ARTISTS_SOURCE,
    filter: ['!', ['has', 'point_count']],
    layout: { visibility: 'none' },
    paint: {
      'circle-color': '#627BC1',
      'circle-radius': 7,
      'circle-stroke-width': 2,
      'circle-stroke-color': '#fff',
    },
  });
}

export function setArtistLayersVisible(map, visible) {
  const v = visible ? 'visible' : 'none';
  for (const id of [CLUSTER_LAYER, CLUSTER_COUNT, UNCLUSTERED_LAYER]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v);
  }
}
