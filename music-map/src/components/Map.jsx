import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './Map.css';

function Map() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [bandsData, setBandsData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Get token at component level for error display
  const token = import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(() => {
    console.log('Map component mounting...');
    console.log('Token present:', !!token);
    console.log('Token preview:', token ? token.substring(0, 20) + '...' : 'undefined');
    
    if (!token) {
      setError('Mapbox token is missing. Please create a .env file with VITE_MAPBOX_TOKEN');
      setIsLoading(false);
      return;
    }

    // Wait for container to be available with retry limit
    let retryCount = 0;
    const maxRetries = 50; // Maximum 5 seconds (50 * 100ms)
    
    const initMap = () => {
      if (!mapContainer.current) {
        retryCount++;
        if (retryCount < maxRetries) {
          console.log(`Map container not ready yet, retrying... (${retryCount}/${maxRetries})`);
          setTimeout(initMap, 100);
        } else {
          console.error('Map container not available after maximum retries');
          setError('Map container failed to initialize. Please refresh the page.');
          setIsLoading(false);
        }
        return;
      }

      try {
        mapboxgl.accessToken = token;

        // Initialize map
        if (map.current) {
          console.log('Map already initialized');
          setIsLoading(false);
          return;
        }
        
        console.log('Initializing Mapbox map...');
        map.current = new mapboxgl.Map({
          container: mapContainer.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [0, 20], // Center on world map
          zoom: 2
        });

        // Add navigation controls
        map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

        // Create a popup for displaying country information
        const popup = new mapboxgl.Popup({
          closeOnClick: false,
          closeButton: true
        });

        // Handle map errors
        map.current.on('error', (e) => {
          console.error('Mapbox error:', e);
          setError(`Map error: ${e.error?.message || 'Unknown error. Check your token has proper scopes.'}`);
          setIsLoading(false);
        });

        // When the map loads, add click handler for countries
        map.current.on('load', () => {
          console.log('Map loaded successfully!');
          setIsLoading(false);
          setError(null);
          
          // Handle click anywhere on the map to detect country
          map.current.on('click', async (e) => {
            const { lng, lat } = e.lngLat;
            
            // Use Mapbox Geocoding API to reverse geocode and get country
            try {
              const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=country&access_token=${token}`
              );
              
              const data = await response.json();
              
              if (data.features && data.features.length > 0) {
                const countryFeature = data.features[0];
                const countryName = countryFeature.text || countryFeature.place_name || 'Unknown Country';
                
                // Set selected country
                setSelectedCountry(countryName);
                
                // Get bands data for this country (with name matching)
                const bands = getBandsForCountry(countryName);
                
                // Create popup content
                const popupContent = createPopupContent(countryName, bands);
                
                popup
                  .setLngLat(e.lngLat)
                  .setHTML(popupContent)
                  .addTo(map.current);
              } else {
                // If no country found, show a message
                popup
                  .setLngLat(e.lngLat)
                  .setHTML('<div class="popup-content"><p>No country detected at this location.</p></div>')
                  .addTo(map.current);
              }
            } catch (error) {
              console.error('Error fetching country data:', error);
              popup
                .setLngLat(e.lngLat)
                .setHTML('<div class="popup-content"><p>Error loading country information.</p></div>')
                .addTo(map.current);
            }
          });

          // Change cursor to indicate clickability
          map.current.getCanvas().style.cursor = 'crosshair';
        });

      } catch (err) {
        console.error('Error initializing map:', err);
        setError(`Failed to initialize map: ${err.message}`);
        setIsLoading(false);
      }
    };
    
    // Start initialization
    initMap();

    // Cleanup
    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, [bandsData, token]);

  // Helper function to normalize country names for matching
  const normalizeCountryName = (name) => {
    return name.trim();
  };

  // Helper function to find bands for a country (handles name variations)
  const getBandsForCountry = (countryName) => {
    if (!bandsData) return [];
    
    // Try exact match first
    if (bandsData[countryName]) {
      return bandsData[countryName];
    }
    
    // Try case-insensitive match
    const normalizedInput = normalizeCountryName(countryName);
    for (const key in bandsData) {
      if (normalizeCountryName(key).toLowerCase() === normalizedInput.toLowerCase()) {
        return bandsData[key];
      }
    }
    
    return [];
  };

  // Function to create popup content
  const createPopupContent = (countryName, bands) => {
    let content = `<div class="popup-content">
      <h3>${countryName}</h3>`;
    
    if (bands && bands.length > 0) {
      content += `<div class="bands-list">
        <h4>Music Bands (${bands.length}):</h4>
        <ul>`;
      bands.forEach(band => {
        const bandName = band.name || band;
        const genre = band.genre ? ` <span class="genre">(${band.genre})</span>` : '';
        content += `<li>${bandName}${genre}</li>`;
      });
      content += `</ul></div>`;
    } else {
      content += `<p class="no-bands">No bands data available for this country.</p>`;
    }
    
    content += `</div>`;
    return content;
  };

  // Function to load bands data from JSON file
  // This can be called when you provide the JSON file with bands data
  // Expected format: { "Country Name": [{ name: "Band Name", ... }, ...] }
  // or simpler: { "Country Name": ["Band 1", "Band 2", ...] }
  const loadBandsData = (jsonData) => {
    setBandsData(jsonData);
  };

  // Load bands data automatically on component mount
  useEffect(() => {
    const loadBandsFromFile = async () => {
      try {
        const response = await fetch('/bands.json');
        if (!response.ok) {
          console.warn('Could not load bands.json file');
          return;
        }
        const data = await response.json();
        setBandsData(data);
        console.log('Bands data loaded successfully:', data);
      } catch (error) {
        console.error('Error loading bands data:', error);
      }
    };

    loadBandsFromFile();
  }, []);

  // Expose loadBandsData function globally so it can be called from console or parent
  useEffect(() => {
    window.loadBandsData = loadBandsData;
    return () => {
      delete window.loadBandsData;
    };
  }, []);

  // Show error if token is missing
  if (!token) {
    return (
      <div className="map-container">
        <div className="error-message">
          <h2>Mapbox Token Missing</h2>
          <p>Please create a <code>.env</code> file in the root directory with:</p>
          <pre>VITE_MAPBOX_TOKEN=your_token_here</pre>
          <p>You can copy the token from <code>token.env</code> and rename that file to <code>.env</code></p>
          <p>After creating the file, restart the development server.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="map-container">
      {/* Always render the container so ref is available */}
      <div ref={mapContainer} className="map-wrapper" />
      
      {/* Show loading overlay */}
      {isLoading && (
        <div className="loading-overlay">
          <div className="error-message">
            <h2>Loading Map...</h2>
            <p>Please wait while the map initializes.</p>
          </div>
        </div>
      )}
      
      {/* Show error overlay */}
      {error && !isLoading && (
        <div className="error-overlay">
          <div className="error-message">
            <h2>Map Error</h2>
            <p>{error}</p>
            <div style={{marginTop: '1rem', fontSize: '0.9em', textAlign: 'left'}}>
              <p><strong>Token Requirements:</strong></p>
              <p>Your Mapbox token needs these scopes (Public scopes):</p>
              <ul style={{textAlign: 'left', marginLeft: '2rem'}}>
                <li>✓ STYLES:TILES</li>
                <li>✓ STYLES:READ</li>
                <li>✓ FONTS:READ</li>
                <li>✓ DATASETS:READ</li>
              </ul>
              <p style={{marginTop: '1rem'}}>Check your token at: <a href="https://account.mapbox.com/access-tokens/" target="_blank" rel="noopener noreferrer">Mapbox Account → Access Tokens</a></p>
            </div>
            <div style={{marginTop: '1rem', fontSize: '0.85em', color: '#888'}}>
              <p><strong>Debug Info:</strong></p>
              <p>Token present: {token ? 'Yes' : 'No'}</p>
              {token && <p>Token preview: {token.substring(0, 30)}...</p>}
            </div>
          </div>
        </div>
      )}
      
      {/* Selected country info */}
      {selectedCountry && (
        <div className="selected-country-info">
          Selected: {selectedCountry}
        </div>
      )}
    </div>
  );
}

export default Map;

