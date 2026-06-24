-- Add allow_replies column to messages (default true = replies enabled)
alter table public.messages add column if not exists allow_replies boolean not null default true;

-- Add admin tracking to time_slots so we can show per-admin availability
alter table public.time_slots add column if not exists admin_id uuid references public.profiles(id) on delete set null;
alter table public.time_slots add column if not exists admin_name text;
