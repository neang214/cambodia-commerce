-- Rules that Prisma 6 cannot express in schema.prisma.

-- ───────────── CHECK constraints ─────────────
ALTER TABLE users ADD CONSTRAINT users_phone_e164
  CHECK (phone ~ '^\+[1-9][0-9]{6,14}$');
ALTER TABLE shop_branches
  ADD CONSTRAINT shop_branches_coords
    CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT shop_branches_rating
    CHECK ("ratingAvg" BETWEEN 0 AND 5 AND "ratingCount" >= 0),
  ADD CONSTRAINT shop_branches_delivery
    CHECK ("deliveryRadiusM" >= 0 AND "deliveryFeeUsd" >= 0 AND "deliveryFeeKhr" >= 0);
ALTER TABLE saved_locations ADD CONSTRAINT saved_locations_coords
  CHECK (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);
ALTER TABLE zones ADD CONSTRAINT zones_root_is_province
  CHECK ((level = 'PROVINCE') = ("parentId" IS NULL));
ALTER TABLE branch_hours ADD CONSTRAINT branch_hours_range
  CHECK ("dayOfWeek" BETWEEN 1 AND 7
     AND "openMinute" BETWEEN 0 AND 1439
     AND "closeMinute" BETWEEN 0 AND 1440);
ALTER TABLE branch_special_hours ADD CONSTRAINT branch_special_hours_range
  CHECK ("isClosed" OR ("openMinute" IS NOT NULL AND "closeMinute" IS NOT NULL
     AND "openMinute" BETWEEN 0 AND 1439 AND "closeMinute" BETWEEN 0 AND 1440));
ALTER TABLE products ADD CONSTRAINT products_barcode_digits
  CHECK (barcode ~ '^[0-9]{8,14}$');
ALTER TABLE exchange_rates ADD CONSTRAINT exchange_rates_positive
  CHECK ("khrPerUsd" > 0);
ALTER TABLE branch_listings
  ADD CONSTRAINT branch_listings_price CHECK ("priceUsd" > 0 AND "priceKhr" > 0),
  ADD CONSTRAINT branch_listings_stock CHECK ("stockQuantity" >= 0),
  ADD CONSTRAINT branch_listings_votes CHECK ("verifiedVotes" >= 0 AND "disputedVotes" >= 0);
ALTER TABLE promotions
  ADD CONSTRAINT promotions_window CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT promotions_value CHECK (
    CASE type
      WHEN 'PERCENTAGE' THEN "percentOff" IS NOT NULL AND "percentOff" > 0 AND "percentOff" <= 100
      WHEN 'FIXED_USD'  THEN "amountOffUsd" IS NOT NULL AND "amountOffUsd" > 0
      WHEN 'FIXED_KHR'  THEN "amountOffKhr" IS NOT NULL AND "amountOffKhr" > 0
      ELSE COALESCE("bundlePriceUsd", 0) >= 0 AND COALESCE("bundlePriceKhr", 0) >= 0
    END);
ALTER TABLE promotion_items ADD CONSTRAINT promotion_items_qty
  CHECK (quantity >= 1 AND "freeQuantity" >= 0);
ALTER TABLE stock_alerts ADD CONSTRAINT stock_alerts_target CHECK (
  type <> 'TARGET_PRICE'
  OR ("targetCurrency" IS NOT NULL AND
      CASE "targetCurrency"
        WHEN 'USD' THEN "targetPriceUsd" IS NOT NULL AND "targetPriceUsd" > 0
        ELSE "targetPriceKhr" IS NOT NULL AND "targetPriceKhr" > 0
      END));
ALTER TABLE reviews ADD CONSTRAINT reviews_rating CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE moderation_reports ADD CONSTRAINT moderation_reports_one_target CHECK (
  num_nonnulls("reportedUserId", "branchId", "productId",
               "listingId", "reviewId", "messageId") <= 1);
ALTER TABLE chat_rooms ADD CONSTRAINT chat_rooms_unread
  CHECK ("buyerUnreadCount" >= 0 AND "merchantUnreadCount" >= 0);

-- ───────────── Partial unique indexes ─────────────
-- NULLs are distinct in @@unique, so cover the NULL cases here.
CREATE UNIQUE INDEX reviews_one_shop_review
  ON reviews ("authorId", "branchId") WHERE "productId" IS NULL;
CREATE UNIQUE INDEX stock_alerts_one_product_wide
  ON stock_alerts ("userId", "productId", type) WHERE "listingId" IS NULL;
CREATE UNIQUE INDEX saved_locations_one_default
  ON saved_locations ("userId") WHERE "isDefault";
CREATE UNIQUE INDEX product_media_one_primary
  ON product_media ("productId") WHERE "isPrimary";
CREATE UNIQUE INDEX branch_media_one_cover
  ON branch_media ("branchId") WHERE "isCover";

-- ───────────── Price freshness and history ─────────────
-- A change to the merchant's own price (not an FX re-calculation) refreshes
-- priceUpdatedAt and clears the crowd votes.
CREATE OR REPLACE FUNCTION listing_price_freshness() RETURNS trigger AS $$
BEGIN
  IF NEW."originalCurrency" <> OLD."originalCurrency"
     OR (NEW."originalCurrency" = 'USD' AND NEW."priceUsd" <> OLD."priceUsd")
     OR (NEW."originalCurrency" = 'KHR' AND NEW."priceKhr" <> OLD."priceKhr") THEN
    IF NEW."priceUpdatedAt" = OLD."priceUpdatedAt" THEN
      NEW."priceUpdatedAt" := now();
    END IF;
    NEW."verifiedVotes"  := 0;
    NEW."disputedVotes"  := 0;
    NEW."lastVerifiedAt" := NULL;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER branch_listings_price_freshness
  BEFORE UPDATE ON branch_listings
  FOR EACH ROW EXECUTE FUNCTION listing_price_freshness();

CREATE OR REPLACE FUNCTION listing_price_snapshot() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW."priceUsd" = OLD."priceUsd"
     AND NEW."priceKhr" = OLD."priceKhr"
     AND NEW."originalCurrency" = OLD."originalCurrency" THEN
    RETURN NULL;
  END IF;
  INSERT INTO price_snapshots (
    id, "listingId", "exchangeRateId", "changedById", "originalCurrency",
    "priceUsd", "priceKhr", "previousPriceUsd", "previousPriceKhr", source, "recordedAt")
  VALUES (
    gen_random_uuid(), NEW.id, NEW."exchangeRateId", NEW."priceUpdatedById", NEW."originalCurrency",
    NEW."priceUsd", NEW."priceKhr",
    CASE WHEN TG_OP = 'UPDATE' THEN OLD."priceUsd" END,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD."priceKhr" END,
    NEW."priceSource", clock_timestamp());
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER branch_listings_price_snapshot
  AFTER INSERT OR UPDATE ON branch_listings
  FOR EACH ROW EXECUTE FUNCTION listing_price_snapshot();

-- ───────────── Branch rating aggregate ─────────────
CREATE OR REPLACE FUNCTION refresh_branch_rating(target uuid) RETURNS void AS $$
BEGIN
  -- Serialise concurrent reviews without blocking foreign-key checks.
  PERFORM 1 FROM shop_branches WHERE id = target FOR NO KEY UPDATE;
  UPDATE shop_branches SET ("ratingAvg", "ratingCount") = (
    SELECT COALESCE(ROUND(AVG(rating), 2), 0), COUNT(*)::int
    FROM reviews WHERE "branchId" = target AND status = 'PUBLISHED')
  WHERE id = target;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION reviews_rating_changed() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM refresh_branch_rating(OLD."branchId"); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM refresh_branch_rating(NEW."branchId"); END IF;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER reviews_rating
  AFTER INSERT OR DELETE OR UPDATE OF rating, status, "branchId" ON reviews
  FOR EACH ROW EXECUTE FUNCTION reviews_rating_changed();

-- ───────────── Cross-row consistency ─────────────
CREATE OR REPLACE FUNCTION check_branch_zones() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM zones d JOIN zones p ON p.id = d."parentId"
    WHERE d.id = NEW."districtId" AND d.level = 'DISTRICT'
      AND p.id = NEW."provinceId" AND p.level = 'PROVINCE') THEN
    RAISE EXCEPTION 'district does not belong to province' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."communeId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM zones WHERE id = NEW."communeId" AND level = 'COMMUNE'
      AND "parentId" = NEW."districtId") THEN
    RAISE EXCEPTION 'commune does not belong to district' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER shop_branches_zones
  BEFORE INSERT OR UPDATE OF "provinceId", "districtId", "communeId" ON shop_branches
  FOR EACH ROW EXECUTE FUNCTION check_branch_zones();

CREATE OR REPLACE FUNCTION check_reply_room() RETURNS trigger AS $$
BEGIN
  IF NEW."replyToId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM messages WHERE id = NEW."replyToId" AND "roomId" = NEW."roomId") THEN
    RAISE EXCEPTION 'reply must target a message in the same room' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER messages_reply_room
  BEFORE INSERT OR UPDATE OF "replyToId", "roomId" ON messages
  FOR EACH ROW EXECUTE FUNCTION check_reply_room();

CREATE OR REPLACE FUNCTION check_alert_listing() RETURNS trigger AS $$
BEGIN
  IF NEW."listingId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM branch_listings WHERE id = NEW."listingId" AND "productId" = NEW."productId") THEN
    RAISE EXCEPTION 'listing is for a different product' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER stock_alerts_listing
  BEFORE INSERT OR UPDATE OF "listingId", "productId" ON stock_alerts
  FOR EACH ROW EXECUTE FUNCTION check_alert_listing();
