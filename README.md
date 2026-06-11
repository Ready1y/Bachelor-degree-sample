# Implementation of an Interactive Geospatial Web Application for Visualization of Music Bands Data in JS and React

Diploma project — an interactive geospatial web application built with JavaScript and React for visualizing music bands data. Artists, their discographies and concert tours are explored through an interactive world map: country choropleths, freehand region selection, tour routes and audience sizes.

## Features

### Map exploration
- **Country choropleth** — countries are shaded by the number of artists in the database; hover and click to explore.
- **Click a country** to open a panel with its artists, genres and stats.
- **Genre filter** — recolors the choropleth to show where a genre is concentrated.
- **Freehand region selection** — draw any shape with a pen tool; every country the shape touches is added to a multi-country filter.
- **Map state persistence** — the viewport is restored when you return from detail pages.

### Artists, albums and songs
- **Artist search and browsing** with genre and multi-country filters.
- **Artist detail page** — bio data, genres, discography grouped by album, tours.
- **Album page** — cover art, metadata and full tracklist with durations.
- Data is ingested from **MusicBrainz** (artists, release groups, tracklists) with cover art from the **Cover Art Archive**.

### Concert tours
- **Tour routes on the map** — ordered stops connected by directional arrows, numbered markers for each city.
- **Crowd sizes** — each stop stores an audience figure; bigger crowds render as bigger city points.
- **Tour status filters** — past / current / future, computed from stop dates.
- **Hover popups** — city, artist, tour name, date and crowd for every stop.

### Data management (CRUD)
- **Add / edit / delete bands** with nested albums and songs.
- **Add / edit tours** with per-stop venue, date, country and crowd size; coordinates are geocoded automatically from city names.
- All world countries (~234) are available for selection; data for excluded regions is never collected.

### Statistics
- **Stats & coverage page** — totals, artists by country, genre distribution; used for the evaluation section of the thesis.

## Architecture

```
React + Vite + Mapbox GL JS  (music-map/)
        │  REST /api/v1
Node.js + Express            (server/)
        │  SQL + PostGIS spatial queries
PostgreSQL + PostGIS         (docker-compose.yml)
        ▲
MusicBrainz API · geo-countries GeoJSON · Mapbox Geocoding
```

- **Frontend** (`music-map/`) — SPA with React Router; Mapbox GL JS renders choropleth, tour and drawing layers from GeoJSON served by the API.
- **Backend** (`server/`) — Express REST API; spatial logic (point-in-polygon, polygon intersection, geometry building) is executed in PostGIS.
- **Database** — normalized schema: `countries`, `artists`, `genres`, `releases`, `recordings`, `tour_routes`, `tour_stops`, `events`, `sync_log`, with cascading deletes and GiST spatial indexes.
- **Data pipeline** — rate-limited MusicBrainz sync scripts populate artists and tracklists; country boundaries are seeded from the geo-countries dataset.

## Quick start

1. **Database**

   ```bash
   docker compose up -d        # PostgreSQL 16 + PostGIS on :5432
   ```

2. **Backend**

   ```bash
   cd server
   cp .env.example .env        # set DATABASE_URL and MAPBOX_TOKEN
   npm install
   npm run db:migrate          # create schema
   npm run db:seed             # seed countries with geometry
   npm run db:seed-countries   # optional: all ~234 world countries
   npm run sync:mb             # fetch artists from MusicBrainz
   npm run sync:tracklists     # fetch album tracklists
   npm run db:seed-tours       # seed documented concert tours
   npm run dev                 # http://localhost:3001
   ```

3. **Frontend**

   ```bash
   cd music-map
   # .env: VITE_MAPBOX_TOKEN=<your token>
   npm install
   npm run dev                 # http://localhost:5173
   ```

## API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/countries` | Countries with artist counts |
| GET | `/api/v1/countries/geojson` | Choropleth GeoJSON (optional `?genre=`) |
| GET | `/api/v1/countries/:iso2` | Country detail |
| GET | `/api/v1/countries/:iso2/artists` | Artists of a country |
| GET | `/api/v1/artists` | Search artists (`?q=&genre=&country=&sort=&limit=`) |
| POST | `/api/v1/artists` | Create band with albums and songs |
| GET | `/api/v1/artists/:id` | Artist detail with discography |
| PUT | `/api/v1/artists/:id` | Update band (upserts albums/songs) |
| DELETE | `/api/v1/artists/:id` | Delete band (cascades) |
| GET | `/api/v1/albums/:id` | Album detail with tracklist |
| GET | `/api/v1/genres` | Genre list |
| GET | `/api/v1/tours` | Tours with date range and status |
| POST | `/api/v1/tours` | Create tour (geocodes stops) |
| GET | `/api/v1/tours/:id` | Tour detail with stops |
| PUT | `/api/v1/tours/:id` | Update tour |
| GET | `/api/v1/tours/geojson` | Tour routes/stops GeoJSON (`?ids=`) |
| GET | `/api/v1/tours/artist/:id` | Tours of an artist |
| GET | `/api/v1/spatial/reverse` | Country at a point (`?lat=&lng=`) |
| POST | `/api/v1/spatial/polygon-countries` | Countries intersecting a drawn polygon |
| POST | `/api/v1/spatial/bbox-countries` | Countries intersecting a bounding box |
| GET | `/api/v1/stats` | Coverage statistics |

## Data sources & attribution

- [MusicBrainz](https://musicbrainz.org/) — artist and release metadata (CC0)
- [Cover Art Archive](https://coverartarchive.org/) — album covers
- [geo-countries](https://github.com/datasets/geo-countries) — country boundary GeoJSON
- Mapbox — base map tiles and geocoding
