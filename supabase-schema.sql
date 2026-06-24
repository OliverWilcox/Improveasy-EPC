-- ============================================================
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================================

-- PROFILES (extends auth.users)
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  name text not null,
  email text not null,
  phone text not null default '',
  business text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'approved' check (status in ('pending', 'approved', 'declined')),
  business_id uuid,
  logo_url text,
  push_token text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

-- Security definer function avoids recursive RLS on profiles
create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
$$;

create policy "Admins can manage all profiles" on public.profiles
  for all using (public.is_admin());

create policy "Allow profile insert on signup" on public.profiles
  for insert with check (auth.uid() = id);


-- Self-referencing FK added after table creation
alter table public.profiles add constraint profiles_business_id_fkey
  foreign key (business_id) references public.profiles(id) on delete set null;


-- INVITE CODES
create table public.invite_codes (
  id uuid default gen_random_uuid() primary key,
  code text not null unique,
  admin_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamptz not null default now()
);

alter table public.invite_codes enable row level security;

create policy "Admins can manage own invite codes" on public.invite_codes
  for all using (auth.uid() = admin_id);

create policy "Anyone authenticated can read invite codes" on public.invite_codes
  for select using (auth.uid() is not null);


-- BANK DETAILS
create table public.bank_details (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null unique,
  bank_name text not null default '',
  account_holder text not null default '',
  sort_code text not null default '',
  account_number text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.bank_details enable row level security;

create policy "Users can manage own bank details" on public.bank_details
  for all using (auth.uid() = user_id);

create policy "Admins can view all bank details" on public.bank_details
  for select using (
    public.is_admin()
  );


-- JOBS
create table public.jobs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  client_name text not null,
  client_email text not null,
  client_phone text not null default '',
  address text not null,
  measures jsonb not null default '[]',
  total_saving integer not null default 0,
  commission integer not null default 0,
  status text not null default 'lead_created',
  created_at timestamptz not null default now()
);

alter table public.jobs enable row level security;

create policy "Users can manage own jobs" on public.jobs
  for all using (auth.uid() = user_id);

create policy "Admins can view all jobs" on public.jobs
  for select using (
    public.is_admin()
  );


-- MESSAGES
create table public.messages (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  from_name text not null default 'Improveasy Admin',
  subject text not null,
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

create policy "Users can view own messages" on public.messages
  for select using (auth.uid() = user_id);

create policy "Users can mark own messages read" on public.messages
  for update using (auth.uid() = user_id);

create policy "Admins can manage all messages" on public.messages
  for all using (
    public.is_admin()
  );


-- TIME SLOTS (admin-managed booking availability)
create table public.time_slots (
  id uuid default gen_random_uuid() primary key,
  date date not null,
  day_label text not null,
  time_label text not null,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.time_slots enable row level security;

create policy "Anyone authenticated can view slots" on public.time_slots
  for select using (auth.uid() is not null);

create policy "Admins can manage time slots" on public.time_slots
  for all using (
    public.is_admin()
  );


-- BOOKINGS
create table public.bookings (
  id uuid default gen_random_uuid() primary key,
  job_id uuid references public.jobs(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  slot_id uuid references public.time_slots(id) on delete set null,
  booking_type text not null check (booking_type in ('energy', 'grant', 'survey')),
  client_name text not null,
  client_email text not null,
  client_phone text not null default '',
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.bookings enable row level security;

create policy "Users can manage own bookings" on public.bookings
  for all using (auth.uid() = user_id);

create policy "Admins can view all bookings" on public.bookings
  for select using (
    public.is_admin()
  );


-- ============================================================
-- WELCOME MESSAGE TRIGGER
-- Automatically sends a welcome message when a profile is created
-- ============================================================
create or replace function public.send_welcome_message()
returns trigger language plpgsql security definer as $$
begin
  insert into public.messages (user_id, from_name, subject, body)
  values (
    new.id,
    'Improveasy Admin',
    'Welcome to Improveasy!',
    'Hi ' || new.name || E',\n\nWelcome to the Improveasy platform!\n\nYour account is currently pending approval. Our team will review your application and get back to you shortly.\n\nOnce approved, you''ll be able to register properties, generate energy reports, and start earning commission.\n\nIf you have any questions in the meantime, please don''t hesitate to get in touch.\n\nBest regards,\nThe Improveasy Team'
  );
  return new;
end;
$$;

create trigger on_profile_created
  after insert on public.profiles
  for each row execute procedure public.send_welcome_message();


-- ============================================================
-- SUPABASE STORAGE BUCKET (run separately or via Dashboard)
-- ============================================================
-- insert into storage.buckets (id, name, public) values ('logos', 'logos', true);
--
-- create policy "Users can upload own logo" on storage.objects
--   for insert with check (bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]);
--
-- create policy "Anyone can view logos" on storage.objects
--   for select using (bucket_id = 'logos');
--
-- create policy "Users can update own logo" on storage.objects
--   for update using (bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]);
--
-- create policy "Users can delete own logo" on storage.objects
--   for delete using (bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]);


-- ============================================================
-- ADMIN USER SETUP
-- After running this, manually set your admin account's role:
-- update public.profiles set role = 'admin', status = 'approved'
-- where email = 'your-admin@email.com';
-- ============================================================
