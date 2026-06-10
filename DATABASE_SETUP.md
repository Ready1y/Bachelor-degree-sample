# Database Setup (PostgreSQL + PostGIS)

You need a PostgreSQL database with the **PostGIS** extension. Pick one option:

## Option A: Supabase (recommended — no local install)

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **Project Settings → Database** and copy the connection string (URI)
3. In Supabase SQL Editor, run:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
4. Create `server/.env`:
   ```env
   DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
   PORT=3001
   MAPBOX_TOKEN=your_mapbox_token
   MUSICBRAINZ_USER_AGENT=MusicMapDiploma/1.0 (your.email@university.edu)
   ```

## Option B: Docker (if you install Docker Desktop later)

```bash
docker compose up -d
```

Then use in `server/.env`:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/music_map
```

## Option C: Local PostgreSQL on Windows

Your install: **PostgreSQL 18** at `D:\postgresql` (service `postgresql-x64-18`).

### Step 1 — Open SQL Shell (psql)

**Git Bash or PowerShell:**
```bash
"D:/postgresql/bin/psql.exe" -U postgres
```

Or use **pgAdmin 4** (installed with PostgreSQL) → connect to **PostgreSQL 18** → right-click **Databases** → **Query Tool**.

Enter the password you chose during PostgreSQL installation.

### Step 2 — Create database + enable PostGIS

Paste and run:
```sql
CREATE DATABASE music_map;
```

Then connect to the new database:
```sql
\c music_map
```

Enable PostGIS:
```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Version();
```

You should see a version string (e.g. `3.6 USE_GEOS=1 ...`).

**Or run the provided script from PowerShell:**
```powershell
& "D:\postgresql\bin\psql.exe" -U postgres -f "d:\sample\Bachelor-degree-sample\server\scripts\init-database.sql"
```

### Step 3 — Create `server/.env`

Copy `server/.env.example` to `server/.env` and set your password:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/music_map
PORT=3001
MAPBOX_TOKEN=your_mapbox_token
MUSICBRAINZ_USER_AGENT=MusicMapDiploma/1.0 (your.email@university.edu)
```

Replace `YOUR_PASSWORD` with your postgres password.

## Initialize the database

```bash
cd server
npm install
npm run db:migrate
npm run db:seed
npm run sync:mb    # ~15-20 min for 10 countries (MusicBrainz rate limit)
npm run dev
```

## Start the full app

Terminal 1 — API:
```bash
cd server
npm run dev
```

Terminal 2 — Frontend:
```bash
cd music-map
npm run dev
```

Open http://localhost:5173
