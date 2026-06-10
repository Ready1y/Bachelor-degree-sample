import './MapControls.css';

function MapControls({ genre, bboxMode, onToggleBbox, onClearGenre }) {
  return (
    <div className="map-controls">
      {genre && (
        <div className="map-controls-active-filter">
          <span>Genre: <strong>{genre}</strong></span>
          <button type="button" onClick={onClearGenre} title="Clear genre filter">
            ×
          </button>
        </div>
      )}
      <button
        type="button"
        className={`map-control-btn ${bboxMode ? 'active' : ''}`}
        onClick={onToggleBbox}
        title="Draw a rectangle to select a region"
      >
        {bboxMode ? 'Cancel selection' : 'Select region'}
      </button>
      <p className="map-controls-hint">
        {bboxMode
          ? 'Drag on the map to select an area'
          : genre
            ? 'Map shows only matching artists'
            : 'Click a country to explore'}
      </p>
    </div>
  );
}

export default MapControls;
