-- Migration v14: Add first_name, last_name, referrer_code to profiles
-- Supports split name registration and unique assessor referrer codes

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS first_name  TEXT,
  ADD COLUMN IF NOT EXISTS last_name   TEXT,
  ADD COLUMN IF NOT EXISTS referrer_code TEXT UNIQUE;

-- Backfill first_name / last_name from existing name column where possible
UPDATE profiles
SET
  first_name = SPLIT_PART(name, ' ', 1),
  last_name  = NULLIF(TRIM(SUBSTRING(name FROM POSITION(' ' IN name) + 1)), '')
WHERE name IS NOT NULL AND first_name IS NULL;

-- Backfill referrer_code for existing accounts:
-- Uses first 2 letters of name (uppercased) + 4-digit sequential number (ordered by created_at)
-- Falls back to 'XX' prefix if name is null/short
WITH numbered AS (
  SELECT
    id,
    UPPER(LEFT(COALESCE(NULLIF(TRIM(name), ''), 'XX'), 2))
      || LPAD(ROW_NUMBER() OVER (ORDER BY created_at)::TEXT, 4, '0') AS new_code
  FROM profiles
  WHERE referrer_code IS NULL
    AND role != 'admin'
)
UPDATE profiles
SET referrer_code = numbered.new_code
FROM numbered
WHERE profiles.id = numbered.id;

-- Index for referrer_code lookups
CREATE INDEX IF NOT EXISTS idx_profiles_referrer_code ON profiles (referrer_code);
