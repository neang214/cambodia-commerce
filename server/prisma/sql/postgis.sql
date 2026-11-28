-- 1. Extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. GiST spatial indexes (same names as in schema.prisma, so no duplicates)
CREATE INDEX IF NOT EXISTS shop_branches_location_gist
  ON shop_branches USING GIST (location);
CREATE INDEX IF NOT EXISTS saved_locations_location_gist
  ON saved_locations USING GIST (location);

-- 3. Keep "location" in sync with latitude/longitude (note: longitude first)
CREATE OR REPLACE FUNCTION sync_location() RETURNS trigger AS $$
BEGIN
  NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER shop_branches_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude, location ON shop_branches
  FOR EACH ROW EXECUTE FUNCTION sync_location();
CREATE OR REPLACE TRIGGER saved_locations_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude, location ON saved_locations
  FOR EACH ROW EXECUTE FUNCTION sync_location();
