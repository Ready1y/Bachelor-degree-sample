import { useEffect, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { api } from '../../services/api';
import MapControls from './MapControls';
import {
  COUNTRY_SOURCE,
  COUNTRY_FILL,
  COUNTRY_OUTLINE,
  ARTISTS_SOURCE,
  UNCLUSTERED_LAYER,
  buildChoroplethFillColor,
  buildFillOpacity,
  addArtistClusterLayers,
  setArtistLayersVisible,
} from './mapLayers';
import '../Map.css';

function MapView({
  selectedIso2,
  genre,
  onCountrySelect,
  onBboxSelect,
  onClearGenre,
}) {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const mapReady = useRef(false);
  const onCountrySelectRef = useRef(onCountrySelect);
  const onBboxSelectRef = useRef(onBboxSelect);
  const genreRef = useRef(genre);
  const bboxModeRef = useRef(false);
  const bboxStartRef = useRef(null);

  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [bboxMode, setBboxMode] = useState(false);
  const [bboxRect, setBboxRect] = useState(null);

  const token = import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(() => {
    onCountrySelectRef.current = onCountrySelect;
  }, [onCountrySelect]);

  useEffect(() => {
    onBboxSelectRef.current = onBboxSelect;
  }, [onBboxSelect]);

  useEffect(() => {
    genreRef.current = genre;
  }, [genre]);

  useEffect(() => {
    bboxModeRef.current = bboxMode;
    if (!bboxMode) {
      setBboxRect(null);
      bboxStartRef.current = null;
      map.current?.dragPan.enable();
    }
  }, [bboxMode]);

  const updateMapData = useCallback(async (activeGenre) => {
    if (!map.current || !mapReady.current) return;

    try {
      const params = activeGenre ? { genre: activeGenre } : {};
      const geojson = await api.getCountryGeoJSON(params);
      map.current.getSource(COUNTRY_SOURCE)?.setData(geojson);
      map.current.setPaintProperty(
        COUNTRY_FILL,
        'fill-color',
        buildChoroplethFillColor(geojson.features, !!activeGenre)
      );
      map.current.setPaintProperty(
        COUNTRY_FILL,
        'fill-opacity',
        buildFillOpacity(selectedIso2, !!activeGenre)
      );

      if (activeGenre) {
        const artistGeo = await api.getArtistGeoJSON({ genre: activeGenre });
        if (map.current.getSource(ARTISTS_SOURCE)) {
          map.current.getSource(ARTISTS_SOURCE).setData(artistGeo);
        }
        setArtistLayersVisible(map.current, true);
      } else {
        setArtistLayersVisible(map.current, false);
        map.current.getSource(ARTISTS_SOURCE)?.setData({
          type: 'FeatureCollection',
          features: [],
        });
      }
    } catch (err) {
      console.error('Failed to update map data:', err);
    }
  }, [selectedIso2]);

  useEffect(() => {
    updateMapData(genre);
  }, [genre, updateMapData]);

  useEffect(() => {
    if (!map.current?.getLayer(COUNTRY_FILL)) return;
    map.current.setPaintProperty(
      COUNTRY_FILL,
      'fill-opacity',
      buildFillOpacity(selectedIso2, !!genre)
    );
    map.current.setPaintProperty(COUNTRY_OUTLINE, 'line-width', [
      'case',
      ['==', ['get', 'iso2'], selectedIso2 || ''],
      2.5,
      0.8,
    ]);
  }, [selectedIso2, genre]);

  const finishBbox = useCallback(async (start, end) => {
    if (!map.current || !start || !end) return;

    const sw = map.current.unproject([Math.min(start.x, end.x), Math.max(start.y, end.y)]);
    const ne = map.current.unproject([Math.max(start.x, end.x), Math.min(start.y, end.y)]);

    const bbox = {
      west: sw.lng,
      south: sw.lat,
      east: ne.lng,
      north: ne.lat,
    };

    setBboxMode(false);
    setBboxRect(null);
    map.current.dragPan.enable();

    try {
      const result = await api.searchBbox({
        ...bbox,
        genre: genreRef.current || undefined,
      });
      onBboxSelectRef.current?.(result.artists || [], bbox);
    } catch (err) {
      console.error('Bbox search failed:', err);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setError('Mapbox token is missing. Set VITE_MAPBOX_TOKEN in .env');
      setIsLoading(false);
      return;
    }
    if (map.current) return;

    mapboxgl.accessToken = token;
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [10, 30],
      zoom: 1.8,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    map.current.on('error', (e) => {
      setError(`Map error: ${e.error?.message || 'Unknown error'}`);
      setIsLoading(false);
    });

    const onMapMouseDown = (e) => {
      if (!bboxModeRef.current) return;
      map.current.dragPan.disable();
      bboxStartRef.current = e.point;
      setBboxRect({ left: e.point.x, top: e.point.y, width: 0, height: 0 });
    };

    const onMapMouseMove = (e) => {
      if (!bboxModeRef.current || !bboxStartRef.current) return;
      const start = bboxStartRef.current;
      setBboxRect({
        left: Math.min(start.x, e.point.x),
        top: Math.min(start.y, e.point.y),
        width: Math.abs(e.point.x - start.x),
        height: Math.abs(e.point.y - start.y),
      });
    };

    const onMapMouseUp = (e) => {
      if (!bboxModeRef.current || !bboxStartRef.current) return;
      const start = bboxStartRef.current;
      bboxStartRef.current = null;
      if (Math.abs(e.point.x - start.x) > 10 && Math.abs(e.point.y - start.y) > 10) {
        finishBbox(start, e.point);
      } else {
        setBboxRect(null);
        map.current.dragPan.enable();
      }
    };

    map.current.on('mousedown', onMapMouseDown);
    map.current.on('mousemove', onMapMouseMove);
    map.current.on('mouseup', onMapMouseUp);

    map.current.on('load', async () => {
      setIsLoading(false);
      setError(null);

      try {
        const geojson = await api.getCountryGeoJSON();
        map.current.addSource(COUNTRY_SOURCE, { type: 'geojson', data: geojson });

        map.current.addLayer({
          id: COUNTRY_FILL,
          type: 'fill',
          source: COUNTRY_SOURCE,
          paint: {
            'fill-color': buildChoroplethFillColor(geojson.features, false),
            'fill-opacity': buildFillOpacity(selectedIso2, false),
          },
        });

        map.current.addLayer({
          id: COUNTRY_OUTLINE,
          type: 'line',
          source: COUNTRY_SOURCE,
          paint: {
            'line-color': '#8fa4e8',
            'line-width': [
              'case',
              ['==', ['get', 'iso2'], selectedIso2 || ''],
              2.5,
              0.8,
            ],
          },
        });

        addArtistClusterLayers(map.current);

        map.current.on('click', COUNTRY_FILL, (e) => {
          if (bboxModeRef.current) return;
          const feature = e.features?.[0];
          if (!feature) return;
          const { iso2, name, artist_count } = feature.properties;
          onCountrySelectRef.current?.({
            iso_alpha2: iso2,
            name,
            artist_count,
          });
        });

        map.current.on('click', UNCLUSTERED_LAYER, (e) => {
          if (bboxModeRef.current) return;
          const f = e.features?.[0];
          if (f?.properties?.id) {
            window.location.href = `/artists/${f.properties.id}`;
          }
        });

        map.current.on('click', async (e) => {
          if (bboxModeRef.current) return;
          const countryHits = map.current.queryRenderedFeatures(e.point, {
            layers: [COUNTRY_FILL],
          });
          const artistHits = map.current.queryRenderedFeatures(e.point, {
            layers: [UNCLUSTERED_LAYER],
          });
          if (countryHits.length > 0 || artistHits.length > 0) return;

          try {
            const { lng, lat } = e.lngLat;
            const country = await api.reverseGeocode(lat, lng);
            if (country?.iso_alpha2 || country?.name) {
              onCountrySelectRef.current?.(country);
            }
          } catch (err) {
            console.error('Reverse geocode failed:', err);
          }
        });

        map.current.on('mouseenter', COUNTRY_FILL, () => {
          if (!bboxModeRef.current) map.current.getCanvas().style.cursor = 'pointer';
        });
        map.current.on('mouseleave', COUNTRY_FILL, () => {
          if (!bboxModeRef.current) map.current.getCanvas().style.cursor = '';
        });
        map.current.on('mouseenter', UNCLUSTERED_LAYER, () => {
          map.current.getCanvas().style.cursor = 'pointer';
        });
        map.current.on('mouseleave', UNCLUSTERED_LAYER, () => {
          if (!bboxModeRef.current) map.current.getCanvas().style.cursor = '';
        });

        mapReady.current = true;
        if (genreRef.current) updateMapData(genreRef.current);
      } catch (err) {
        console.error('Failed to load country layer:', err);
      }
    });

    return () => {
      map.current?.off('mousedown', onMapMouseDown);
      map.current?.off('mousemove', onMapMouseMove);
      map.current?.off('mouseup', onMapMouseUp);
      map.current?.remove();
      map.current = null;
      mapReady.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!token) {
    return (
      <div className="map-container">
        <div className="error-message">
          <h2>Mapbox Token Missing</h2>
          <p>Add <code>VITE_MAPBOX_TOKEN</code> to <code>music-map/.env</code></p>
        </div>
      </div>
    );
  }

  return (
    <div className="map-container">
      <div ref={mapContainer} className="map-wrapper" />
      <MapControls
        genre={genre}
        bboxMode={bboxMode}
        onToggleBbox={() => setBboxMode((m) => !m)}
        onClearGenre={onClearGenre}
      />
      {bboxRect && (
        <div
          className="bbox-overlay"
          style={{
            left: bboxRect.left,
            top: bboxRect.top,
            width: bboxRect.width,
            height: bboxRect.height,
          }}
        />
      )}
      {isLoading && (
        <div className="loading-overlay">
          <div className="error-message">
            <h2>Loading Map...</h2>
          </div>
        </div>
      )}
      {error && !isLoading && (
        <div className="error-overlay">
          <div className="error-message">
            <h2>Map Error</h2>
            <p>{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default MapView;
