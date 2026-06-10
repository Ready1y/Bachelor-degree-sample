import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../.env') });

export const config = {
  port: Number(process.env.PORT) || 3001,
  databaseUrl: process.env.DATABASE_URL,
  mapboxToken: process.env.MAPBOX_TOKEN,
  musicbrainzUserAgent:
    process.env.MUSICBRAINZ_USER_AGENT ||
    'MusicMapDiploma/1.0 (contact@example.com)',
};

/** 25 countries with major global music markets */
export const MUSIC_COUNTRIES = [
  { iso2: 'US', iso3: 'USA', name: 'United States', mbArea: 'United States' },
  { iso2: 'GB', iso3: 'GBR', name: 'United Kingdom', mbArea: 'United Kingdom' },
  { iso2: 'DE', iso3: 'DEU', name: 'Germany', mbArea: 'Germany' },
  { iso2: 'FR', iso3: 'FRA', name: 'France', mbArea: 'France' },
  { iso2: 'JP', iso3: 'JPN', name: 'Japan', mbArea: 'Japan' },
  { iso2: 'BR', iso3: 'BRA', name: 'Brazil', mbArea: 'Brazil' },
  { iso2: 'CA', iso3: 'CAN', name: 'Canada', mbArea: 'Canada' },
  { iso2: 'AU', iso3: 'AUS', name: 'Australia', mbArea: 'Australia' },
  { iso2: 'IT', iso3: 'ITA', name: 'Italy', mbArea: 'Italy' },
  { iso2: 'ES', iso3: 'ESP', name: 'Spain', mbArea: 'Spain' },
  { iso2: 'SE', iso3: 'SWE', name: 'Sweden', mbArea: 'Sweden' },
  { iso2: 'NL', iso3: 'NLD', name: 'Netherlands', mbArea: 'Netherlands' },
  { iso2: 'PL', iso3: 'POL', name: 'Poland', mbArea: 'Poland' },
  { iso2: 'MX', iso3: 'MEX', name: 'Mexico', mbArea: 'Mexico' },
  { iso2: 'KR', iso3: 'KOR', name: 'South Korea', mbArea: 'South Korea' },
  { iso2: 'AR', iso3: 'ARG', name: 'Argentina', mbArea: 'Argentina' },
  { iso2: 'IE', iso3: 'IRL', name: 'Ireland', mbArea: 'Ireland' },
  { iso2: 'BE', iso3: 'BEL', name: 'Belgium', mbArea: 'Belgium' },
  { iso2: 'NO', iso3: 'NOR', name: 'Norway', mbArea: 'Norway' },
  { iso2: 'FI', iso3: 'FIN', name: 'Finland', mbArea: 'Finland' },
  { iso2: 'AT', iso3: 'AUT', name: 'Austria', mbArea: 'Austria' },
  { iso2: 'CH', iso3: 'CHE', name: 'Switzerland', mbArea: 'Switzerland' },
  { iso2: 'NZ', iso3: 'NZL', name: 'New Zealand', mbArea: 'New Zealand' },
  { iso2: 'IN', iso3: 'IND', name: 'India', mbArea: 'India' },
  { iso2: 'RU', iso3: 'RUS', name: 'Russia', mbArea: 'Russia' },
];

export const ARTISTS_PER_COUNTRY = 30;
