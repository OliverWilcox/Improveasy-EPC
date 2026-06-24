-- Migration v16: Add referrer_code to bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS referrer_code TEXT;
