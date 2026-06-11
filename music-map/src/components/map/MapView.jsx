import { useEffect, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { api } from '../../services/api';
import MapControls from './MapControls';
import {
  COUNTRY_SOURCE,
  COUNTRY_FILL,
  COUNTRY_OUTLINE,
  TOURS_SOURCE,
  TOUR_LINE_LAYER,
  TOUR_STOP_LAYER,
  buildChoroplethFillColor,
  buildFillOpacity,
  addTourLayers,
  setTourLayersVisible,
  addDrawLayers,
  updateDrawPath,
} from './mapLayers';
import '../Map.css';

const MAP_VIEW_KEY = 'music-map-view';

function loadSavedView() {
  try {
    const saved = sessionStorage.getItem(MAP_VIEW_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    /* corrupted state */
  }
  return null;
}

function MapView({
  selectedIso2,
  genre,
  countryFilters,
  selectedTourIds,
  onCountrySelect,
  onBboxCountries,
  onClearGenre,
}) {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const mapReady = useRef(false);
  const onCountrySelectRef = useRef(onCountrySelect);
  const onBboxCountriesRef = useRef(onBboxCountries);
  const genreRef = useRef(genre);
  const drawModeRef = useRef(false);
  const drawPointsRef = useRef(null);
  const drawFinishedAtRef = useRef(0);

  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [drawMode, setDrawMode] = useState(false);

  const token = import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(() => {
    onCountrySelectRef.current = onCountrySelect;
  }, [onCountrySelect]);

  useEffect(() => {
    onBboxCountriesRef.current = onBboxCountries;
  }, [onBboxCountries]);

  useEffect(() => {
    genreRef.current = genre;
  }, [genre]);

  useEffect(() => {
    drawModeRef.current = drawMode;
    if (map.current) {
      map.current.getCanvas().style.cursor = drawMode ? 'crosshair' : '';
    }
    if (!drawMode) {
      drawPointsRef.current = null;
      if (map.current) updateDrawPath(map.current, null);
      map.current?.dragPan.enable();
    }
  }, [drawMode]);

  const updateMapData = useCallback(async (activeGenre) => {
    if (!map.current || !mapReady.current) return;

    const hasFilter = !!activeGenre;

    try {
      const countryParams = activeGenre ? { genre: activeGenre } : {};
      const geojson = await api.getCountryGeoJSON(countryParams);
      map.current.getSource(COUNTRY_SOURCE)?.setData(geojson);
      map.current.setPaintProperty(
        COUNTRY_FILL,
        'fill-color',
        buildChoroplethFillColor(geojson.features, hasFilter)
      );
      map.current.setPaintProperty(
        COUNTRY_FILL,
        'fill-opacity',
        buildFillOpacity(selectedIso2, hasFilter)
      );
    } catch (err) {
      console.error('Failed to update map data:', err);
    }
  }, [selectedIso2]);

  useEffect(() => {
    updateMapData(genre);
  }, [genre, updateMapData]);

  useEffect(() => {
    if (!map.current || !mapReady.current) return;

    const loadTours = async () => {
      if (!selectedTourIds?.length) {
        setTourLayersVisible(map.current, false);
        return;
      }
      try {
        const tourGeo = await api.getToursGeoJSON({
          ids: selectedTourIds.join(','),
        });
        map.current.getSource(TOURS_SOURCE)?.setData(tourGeo);
        setTourLayersVisible(map.current, tourGeo.features?.length > 0);

        if (tourGeo.features?.length > 0) {
          const bounds = new mapboxgl.LngLatBounds();
          for (const f of tourGeo.features) {
            if (f.geometry.type === 'Point') {
              bounds.extend(f.geometry.coordinates);
            } else if (f.geometry.type === 'LineString') {
              for (const coord of f.geometry.coordinates) bounds.extend(coord);
            }
          }
          if (!bounds.isEmpty()) {
            map.current.fitBounds(bounds, { padding: 80, maxZoom: 6 });
          }
        }
      } catch (err) {
        console.error('Failed to load tours:', err);
        setTourLayersVisible(map.current, false);
      }
    };

    loadTours();
  }, [selectedTourIds]);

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

  const finishDraw = useCallback(async (points) => {
    if (!map.current) return;

    drawFinishedAtRef.current = Date.now();
    setDrawMode(false);
    updateDrawPath(map.current, null);
    map.current.dragPan.enable();

    if (!points || points.length < 3) return;

    try {
      const result = await api.getPolygonCountries({ coordinates: points });
      onBboxCountriesRef.current?.(result.countries || []);
    } catch (err) {
      console.error('Polygon country search failed:', err);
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
    const savedView = loadSavedView();
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: savedView?.center || [10, 30],
      zoom: savedView?.zoom ?? 1.8,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    map.current.on('moveend', () => {
      try {
        sessionStorage.setItem(
          MAP_VIEW_KEY,
          JSON.stringify({
            center: map.current.getCenter().toArray(),
            zoom: map.current.getZoom(),
          })
        );
      } catch {
        /* storage full */
      }
    });

    map.current.on('error', (e) => {
      setError(`Map error: ${e.error?.message || 'Unknown error'}`);
      setIsLoading(false);
    });

    const onMapMouseDown = (e) => {
      if (!drawModeRef.current) return;
      map.current.dragPan.disable();
      drawPointsRef.current = [[e.lngLat.lng, e.lngLat.lat]];
      updateDrawPath(map.current, drawPointsRef.current);
    };

    const onMapMouseMove = (e) => {
      if (!drawModeRef.current || !drawPointsRef.current) return;
      drawPointsRef.current.push([e.lngLat.lng, e.lngLat.lat]);
      updateDrawPath(map.current, drawPointsRef.current);
    };

    const onMapMouseUp = () => {
      if (!drawModeRef.current || !drawPointsRef.current) return;
      const points = drawPointsRef.current;
      drawPointsRef.current = null;
      finishDraw(points);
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

        addTourLayers(map.current);
        addDrawLayers(map.current);

        const tourStopPopup = new mapboxgl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 14,
          maxWidth: '300px',
        });

        const showStopPopup = (e) => {
          const features = map.current.queryRenderedFeatures(e.point, {
            layers: [TOUR_STOP_LAYER],
          });
          if (!features.length) return;

          const city = features[0].properties.city_name || 'Tour stop';
          const seen = new Set();
          const lines = [];
          for (const f of features) {
            const p = f.properties;
            const key = `${p.artist_name}|${p.tour_name}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const crowd = p.crowd_size
              ? `<span class="tour-popup-crowd">👥 ${Number(p.crowd_size).toLocaleString('en-US')}</span>`
              : '';
            lines.push(
              `<div class="tour-popup-row">
                 <span class="tour-popup-artist">${p.artist_name || ''}</span>
                 → ${p.tour_name || ''}${p.event_date ? ` <span class="tour-popup-date">(${p.event_date})</span>` : ''} ${crowd}
               </div>`
            );
          }

          tourStopPopup
            .setLngLat(features[0].geometry.coordinates)
            .setHTML(
              `<div class="tour-popup">
                 <div class="tour-popup-city">${city}</div>
                 ${lines.join('')}
               </div>`
            )
            .addTo(map.current);
        };

        map.current.on('mouseenter', TOUR_STOP_LAYER, (e) => {
          map.current.getCanvas().style.cursor = 'pointer';
          showStopPopup(e);
        });
        map.current.on('mousemove', TOUR_STOP_LAYER, showStopPopup);
        map.current.on('mouseleave', TOUR_STOP_LAYER, () => {
          if (!drawModeRef.current) map.current.getCanvas().style.cursor = '';
          tourStopPopup.remove();
        });

        const tourLinePopup = new mapboxgl.Popup({
          closeButton: false,
          closeOnClick: false,
          maxWidth: '280px',
        });

        map.current.on('mouseenter', TOUR_LINE_LAYER, (e) => {
          const f = e.features?.[0];
          if (!f) return;
          const p = f.properties;
          tourLinePopup
            .setLngLat(e.lngLat)
            .setHTML(
              `<div class="tour-popup">
                 <div class="tour-popup-city">${p.artist_name || ''}</div>
                 <div class="tour-popup-row">${p.tour_name || ''}${p.tour_year ? ` (${p.tour_year})` : ''}</div>
               </div>`
            )
            .addTo(map.current);
        });
        map.current.on('mouseleave', TOUR_LINE_LAYER, () => {
          tourLinePopup.remove();
        });

        map.current.on('click', COUNTRY_FILL, (e) => {
          if (drawModeRef.current || Date.now() - drawFinishedAtRef.current < 400) return;
          const feature = e.features?.[0];
          if (!feature) return;
          const { iso2, name, artist_count } = feature.properties;
          onCountrySelectRef.current?.({
            iso_alpha2: iso2,
            name,
            artist_count,
          });
        });

        map.current.on('click', async (e) => {
          if (drawModeRef.current || Date.now() - drawFinishedAtRef.current < 400) return;
          const countryHits = map.current.queryRenderedFeatures(e.point, {
            layers: [COUNTRY_FILL],
          });
          if (countryHits.length > 0) return;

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
          if (!drawModeRef.current) map.current.getCanvas().style.cursor = 'pointer';
        });
        map.current.on('mouseleave', COUNTRY_FILL, () => {
          if (!drawModeRef.current) map.current.getCanvas().style.cursor = '';
        });

        mapReady.current = true;
        updateMapData(genreRef.current);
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
        countryFilter={countryFilters?.length > 0}
        drawMode={drawMode}
        toursActive={selectedTourIds?.length > 0}
        onToggleDraw={() => setDrawMode((m) => !m)}
        onClearGenre={onClearGenre}
      />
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
