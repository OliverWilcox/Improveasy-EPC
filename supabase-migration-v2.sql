-- ============================================================
-- MIGRATION v2 — Run this in Supabase SQL Editor
-- Adds: activity_logs, commission_settings
-- Fixes: time_slots column names, bookings nullable fields
-- ============================================================


-- ACTIVITY LOGS
-- Stores admin audit trail: user actions, status changes, logins, etc.
create table if not exists public.activity_logs (
  id uuid default gen_random_uuid() primary key,
  ts timestamptz not null default now(),
  user_email text not null default '',
  action text not null,
  detail text not null default '',
  level text not null default 'info' check (level in ('info', 'warn')),
  created_at timestamptz not null default now()
);

alter table public.activity_logs enable row level security;

create policy "Admins can manage activity logs" on public.activity_logs
  for all using (public.is_admin());

create policy "System can insert activity logs" on public.activity_logs
  for insert with check (true);


-- COMMISSION SETTINGS
-- Single-row config table for admin-adjustable commission rates
create table if not exists public.commission_settings (
  id integer primary key default 1,
  default_rate numeric not null default 15,
  assessor_rate numeric not null default 10,
  introducer_rate numeric not null default 5,
  min_job_value numeric not null default 100,
  updated_at timestamptz not null default now(),
  check (id = 1)
);

alter table public.commission_settings enable row level security;

create policy "Admins can manage commission settings" on public.commission_settings
  for all using (public.is_admin());

create policy "Anyone authenticated can read commission settings" on public.commission_settings
  for select using (auth.uid() is not null);

-- Insert default row if not exists
insert into public.commission_settings (id, default_rate, assessor_rate, introducer_rate, min_job_value)
values (1, 15, 10, 5, 100)
on conflict (id) do nothing;


-- FIX TIME SLOTS column names (day_label → day, time_label → time)
-- Only run the rename if columns still have the old names
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'time_slots' and column_name = 'day_label'
  ) then
    alter table public.time_slots rename column day_label to day;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_name = 'time_slots' and column_name = 'time_label'
  ) then
    alter table public.time_slots rename column time_label to time;
  end if;
end $$;


-- FIX BOOKINGS: make job_id and client_email nullable
-- (booking can exist without a confirmed job_id; client_email not always captured)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'bookings' and column_name = 'job_id'
      and is_nullable = 'NO'
  ) then
    alter table public.bookings alter column job_id drop not null;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_name = 'bookings' and column_name = 'client_email'
      and is_nullable = 'NO'
  ) then
    alter table public.bookings alter column client_email set default '';
  end if;
end $$;


-- ACTIVITY LOG TRIGGER: auto-log job status changes
create or replace function public.log_job_status_change()
returns trigger language plpgsql security definer as $$
begin
  if old.status is distinct from new.status then
    insert into public.activity_logs (user_email, action, detail, level)
    values (
      coalesce((select email from auth.users where id = auth.uid()), 'system'),
      'Job status updated',
      'Job for ' || new.client_name || ' changed from ' || old.status || ' to ' || new.status,
      'info'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists on_job_status_change on public.jobs;
create trigger on_job_status_change
  after update of status on public.jobs
  for each row execute procedure public.log_job_status_change();


-- ACTIVITY LOG TRIGGER: auto-log new job registrations
create or replace function public.log_job_created()
returns trigger language plpgsql security definer as $$
begin
  insert into public.activity_logs (user_email, action, detail, level)
  values (
    coalesce((select email from auth.users where id = new.user_id), 'system'),
    'Report generated',
    'Energy report registered for ' || new.client_name || ' at ' || new.address,
    'info'
  );
  return new;
end;
$$;

drop trigger if exists on_job_created on public.jobs;
create trigger on_job_created
  after insert on public.jobs
  for each row execute procedure public.log_job_created();


-- ACTIVITY LOG TRIGGER: auto-log profile status changes (approve/decline)
create or replace function public.log_profile_status_change()
returns trigger language plpgsql security definer as $$
begin
  if old.status is distinct from new.status then
    insert into public.activity_logs (user_email, action, detail, level)
    values (
      coalesce((select email from auth.users where id = auth.uid()), 'system'),
      case when new.status = 'approved' then 'User approved' else 'User declined' end,
      new.name || ' (' || new.business || ') status changed to ' || new.status,
      case when new.status = 'approved' then 'info' else 'warn' end
    );
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_status_change on public.profiles;
create trigger on_profile_status_change
  after update of status on public.profiles
  for each row execute procedure public.log_profile_status_change();
