-- Migration v17: Add trade_role to profiles (assessor trade type from signup)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS trade_role TEXT;
