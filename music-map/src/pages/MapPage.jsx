import { useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import MapView from '../components/map/MapView';
import CountryPanel from '../components/map/CountryPanel';
import { api } from '../services/api';
import './MapPage.css';

function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tourArtistId = searchParams.get('tour');

  const [selectedCountry, setSelectedCountry] = useState(null);
  const [countryFilters, setCountryFilters] = useState([]);
  const [genre, setGenre] = useState('');
  const [selectedTourIds, setSelectedTourIds] = useState([]);

  useEffect(() => {
    if (!tourArtistId) return;
    api
      .getArtistTours(tourArtistId)
      .then((tours) => {
        const ids = (tours || []).map((t) => t.id);
        if (ids.length) setSelectedTourIds(ids);
      })
      .catch(() => {});
  }, [tourArtistId]);

  const handleToursChange = useCallback(
    (ids) => {
      setSelectedTourIds(ids);
      if (tourArtistId) setSearchParams({});
    },
    [tourArtistId, setSearchParams]
  );

  const handleCountrySelect = useCallback((country) => {
    setSelectedCountry(country);
    setCountryFilters(country?.iso_alpha2 ? [country.iso_alpha2] : []);
  }, []);

  const handleCountryFiltersChange = useCallback((codes) => {
    setCountryFilters(codes);
    if (codes.length !== 1) setSelectedCountry(null);
  }, []);

  const handleBboxCountries = useCallback((countries) => {
    const codes = countries.map((c) => c.iso_alpha2);
    setCountryFilters(codes);
    setSelectedCountry(null);
  }, []);

  const handleGenreChange = useCallback((value) => {
    setGenre(value);
  }, []);

  const clearAllFilters = useCallback(() => {
    setGenre('');
    setCountryFilters([]);
    setSelectedCountry(null);
  }, []);

  return (
    <div className="map-page">
      <Sidebar
        selectedCountry={selectedCountry}
        onCountrySelect={handleCountrySelect}
        countryFilters={countryFilters}
        onCountryFiltersChange={handleCountryFiltersChange}
        genre={genre}
        onGenreChange={handleGenreChange}
        onClearAll={clearAllFilters}
        selectedTourIds={selectedTourIds}
        onToursChange={handleToursChange}
        defaultTab={tourArtistId ? 'tours' : 'artists'}
      />
      <main className="map-main">
        <MapView
          selectedIso2={selectedCountry?.iso_alpha2}
          genre={genre}
          countryFilters={countryFilters}
          selectedTourIds={selectedTourIds}
          onCountrySelect={handleCountrySelect}
          onBboxCountries={handleBboxCountries}
          onClearGenre={() => handleGenreChange('')}
        />
        <CountryPanel
          country={selectedCountry}
          genre={genre}
          onClose={() => handleCountrySelect(null)}
        />
      </main>
    </div>
  );
}

export default MapPage;
