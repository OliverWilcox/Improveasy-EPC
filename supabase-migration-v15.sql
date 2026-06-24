-- Migration v15: Dynamic availability system
-- Replaces manual time_slots management with rules-based slot generation

-- Global availability settings (single row, id=1)
CREATE TABLE IF NOT EXISTS availability_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '17:00',
  call_duration_mins INTEGER NOT NULL DEFAULT 30,
  gap_mins INTEGER NOT NULL DEFAULT 60,
  days_of_week INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5], -- 0=Sun 1=Mon … 6=Sat
  advance_days INTEGER NOT NULL DEFAULT 60,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO availability_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Blocked dates: dates the team is unavailable (holidays, days off, etc.)
CREATE TABLE IF NOT EXISTS blocked_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL UNIQUE,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add date/time fields directly to bookings (new system no longer requires time_slots)
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS booking_date TEXT,
  ADD COLUMN IF NOT EXISTS booking_time TEXT,
  ADD COLUMN IF NOT EXISTS booking_day  TEXT;

-- Backfill booking_date/time/day from existing time_slots joins
UPDATE bookings b
SET
  booking_date = ts.date,
  booking_time = ts.time,
  booking_day  = ts.day
FROM time_slots ts
WHERE b.slot_id = ts.id
  AND b.booking_date IS NULL;

CREATE INDEX IF NOT EXISTS idx_bookings_booking_date ON bookings (booking_date);
