import { useState, useCallback } from 'react';
import Sidebar from '../components/layout/Sidebar';
import MapView from '../components/map/MapView';
import CountryPanel from '../components/map/CountryPanel';
import './MapPage.css';

function MapPage() {
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [genre, setGenre] = useState('');
  const [bboxArtists, setBboxArtists] = useState(null);
  const [bboxLabel, setBboxLabel] = useState(null);

  const handleCountrySelect = useCallback((country) => {
    setSelectedCountry(country);
    setBboxArtists(null);
    setBboxLabel(null);
  }, []);

  const handleBboxSelect = useCallback((artists, bbox) => {
    setBboxArtists(artists);
    setBboxLabel(
      `Region: ${bbox.south.toFixed(1)}°–${bbox.north.toFixed(1)}°N, ${bbox.west.toFixed(1)}°–${bbox.east.toFixed(1)}°E`
    );
    setSelectedCountry(null);
  }, []);

  const handleGenreChange = useCallback((value) => {
    setGenre(value);
    setBboxArtists(null);
    setBboxLabel(null);
  }, []);

  const clearBbox = useCallback(() => {
    setBboxArtists(null);
    setBboxLabel(null);
  }, []);

  return (
    <div className="map-page">
      <Sidebar
        selectedCountry={selectedCountry}
        onCountrySelect={handleCountrySelect}
        genre={genre}
        onGenreChange={handleGenreChange}
        bboxArtists={bboxArtists}
        bboxLabel={bboxLabel}
        onClearBbox={clearBbox}
      />
      <main className="map-main">
        <MapView
          selectedIso2={selectedCountry?.iso_alpha2}
          genre={genre}
          onCountrySelect={handleCountrySelect}
          onBboxSelect={handleBboxSelect}
          onClearGenre={() => handleGenreChange('')}
        />
        <CountryPanel
          country={selectedCountry}
          genre={genre}
          onClose={() => setSelectedCountry(null)}
        />
      </main>
    </div>
  );
}

export default MapPage;
