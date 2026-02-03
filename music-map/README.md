# Music Map - Interactive World Map

An interactive world map application built with React and Vite, using Mapbox to display music bands from different countries.

## Features

- Interactive world map powered by Mapbox
- Click on any country to see music bands from that country
- Popup window displays bands information
- Ready to integrate with JSON data file containing bands information

## Setup

### 1. Environment Variables

Vite requires environment variables to be in a `.env` file. You need to create a `.env` file in the root directory with your Mapbox token:

```env
VITE_MAPBOX_TOKEN=your_mapbox_token_here
```

**Note:** If you have a `token.env` file, you need to rename it to `.env` for Vite to load it automatically.

### 2. Install Dependencies

```bash
npm install
```

### 3. Run Development Server

```bash
npm run dev
```

## Adding Bands Data

When you have your JSON file with music bands information, you can load it in two ways:

### Option 1: Using the utility function

```javascript
import { loadBandsDataToMap } from './utils/loadBandsData';

// Load the JSON file
loadBandsDataToMap('/path/to/your/bands-data.json');
```

### Option 2: Using the global function (from browser console)

```javascript
// First, fetch and parse your JSON file
fetch('/path/to/your/bands-data.json')
  .then(res => res.json())
  .then(data => {
    window.loadBandsData(data);
  });
```

### Expected JSON Format

The JSON file should follow this structure:

```json
{
  "United States": [
    { "name": "Band Name 1", "genre": "Rock" },
    { "name": "Band Name 2", "genre": "Jazz" }
  ],
  "United Kingdom": [
    "The Beatles",
    "The Rolling Stones"
  ],
  "Germany": [
    { "name": "Rammstein" },
    "Kraftwerk"
  ]
}
```

You can use either:
- Array of objects: `[{ "name": "Band Name", ... }]`
- Array of strings: `["Band Name 1", "Band Name 2"]`

## Project Structure

```
music-map/
├── src/
│   ├── components/
│   │   ├── Map.jsx          # Main map component
│   │   └── Map.css          # Map styling
│   ├── utils/
│   │   └── loadBandsData.js # Utility to load bands data
│   ├── App.jsx              # Main app component
│   └── main.jsx             # Entry point
├── .env                     # Environment variables (create this)
└── package.json
```

## Technologies Used

- React 19
- Vite
- Mapbox GL JS
- Mapbox Geocoding API

## License

MIT
