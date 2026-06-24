-- ============================================================
-- MIGRATION v4 — Run this in Supabase SQL Editor
-- Adds: RLS policy allowing authenticated users to read admin
--       profiles (required for agent linking features)
-- ============================================================

-- Agents need to read their linked admin's profile (name, business, email)
-- for the "Your Business" section and for the signup invite code flow.
create policy "Authenticated users can read admin profiles" on public.profiles
  for select using (auth.uid() is not null and role = 'admin');
