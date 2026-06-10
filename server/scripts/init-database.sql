-- Run this once as the postgres superuser.
-- Creates the project database and enables PostGIS.

CREATE DATABASE music_map
  WITH ENCODING 'UTF8'
       LC_COLLATE = 'English_United States.1252'
       LC_CTYPE = 'English_United States.1252'
       TEMPLATE template0;

\c music_map

CREATE EXTENSION IF NOT EXISTS postgis;

-- Verify PostGIS is working:
SELECT PostGIS_Version();
