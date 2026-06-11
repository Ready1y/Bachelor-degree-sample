import './MapControls.css';

function MapControls({
  genre,
  countryFilter,
  drawMode,
  toursActive,
  onToggleDraw,
  onClearGenre,
}) {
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
        className={`map-control-btn ${drawMode ? 'active' : ''}`}
        onClick={onToggleDraw}
        title="Draw a freehand shape to select countries"
      >
        {drawMode ? 'Cancel drawing' : '✏ Draw region'}
      </button>
      <p className="map-controls-hint">
        {drawMode
          ? 'Hold the mouse and draw a shape around the countries you want'
          : toursActive
            ? 'Hover a stop to see tours through that city'
            : genre || countryFilter
              ? 'Map filtered by your selection'
              : 'Click a country to explore, or open the Tours tab'}
      </p>
    </div>
  );
}

export default MapControls;
