-- 1. Booking integrity: Postgres itself refuses overlapping stays.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS booking_dates_valid;
ALTER TABLE "Booking" ADD CONSTRAINT booking_dates_valid
  CHECK ("checkOut" > "checkIn" AND "nights" > 0 AND "guests" > 0);

ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS booking_no_overlap;
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    "propertyId" WITH =,
    daterange("checkIn", "checkOut", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN'));

-- 1b. Hold policy (Day 3): a PENDING reservation is only a timed hold, so it MUST carry an expiry.
--     Rows created before holdExpiresAt existed get a 36 hour grace window instead of being lost.
UPDATE "Booking" SET "holdExpiresAt" = now() + interval '36 hours'
  WHERE "status" = 'PENDING' AND "holdExpiresAt" IS NULL;

ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS booking_pending_has_hold;
ALTER TABLE "Booking" ADD CONSTRAINT booking_pending_has_hold
  CHECK ("status" <> 'PENDING' OR "holdExpiresAt" IS NOT NULL);

-- 2. Domain sanity checks.
ALTER TABLE "Review" DROP CONSTRAINT IF EXISTS review_rating_range;
ALTER TABLE "Review" ADD CONSTRAINT review_rating_range CHECK ("rating" BETWEEN 1 AND 5);

ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS property_positive_values;
ALTER TABLE "Property" ADD CONSTRAINT property_positive_values
  CHECK ("nightlyRateCents" > 0 AND "maxGuests" > 0 AND "bedrooms" >= 0);

-- 3. Lock the public Data API. We never use supabase-js, so no policies are needed.
--    Prisma connects as `postgres` (BYPASSRLS) and is unaffected.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;