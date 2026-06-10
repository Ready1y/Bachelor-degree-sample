# Interactive Geospatial Visualization of Music Bands

Diploma project — explore music artists on an interactive world map.

## Stack

- **Frontend:** React + Vite + Mapbox GL JS (`music-map/`)
- **Backend:** Node.js + Express (`server/`)
- **Database:** PostgreSQL + PostGIS
- **Data:** MusicBrainz API, Natural Earth country boundaries

## Quick start

1. **Set up database** — see [DATABASE_SETUP.md](./DATABASE_SETUP.md)
2. **Backend:**
   ```bash
   cd server
   cp .env.example .env   # edit DATABASE_URL and MAPBOX_TOKEN
   npm install
   npm run db:migrate
   npm run db:seed
   npm run sync:mb
   npm run dev
   ```
3. **Frontend:**
   ```bash
   cd music-map
   npm install
   npm run dev
   ```
4. Open http://localhost:5173

## API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/countries` | List countries with artist counts |
| GET | `/api/v1/countries/geojson` | Country choropleth layer |
| GET | `/api/v1/countries/:iso2/artists` | Artists by country |
| GET | `/api/v1/artists?q=` | Search artists |
| GET | `/api/v1/artists/:id` | Artist detail |
| GET | `/api/v1/spatial/reverse?lat=&lng=` | Country at point |
| GET | `/api/v1/stats` | Coverage statistics |
