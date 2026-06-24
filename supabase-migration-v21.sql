-- Password reset codes table (custom OTP flow via Resend)
CREATE TABLE IF NOT EXISTS password_reset_codes (
  id         uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  email      text        NOT NULL,
  code       text        NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  expires_at timestamptz DEFAULT (now() + interval '1 hour') NOT NULL,
  used       boolean     DEFAULT false NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prc_email   ON password_reset_codes(email);
CREATE INDEX IF NOT EXISTS idx_prc_expires ON password_reset_codes(expires_at);

-- Helper called by the reset-password edge function (service role only)
CREATE OR REPLACE FUNCTION get_user_id_by_email(user_email text)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = auth, public
AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(user_email) LIMIT 1;
$$;
