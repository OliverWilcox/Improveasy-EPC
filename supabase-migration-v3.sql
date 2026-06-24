-- ============================================================
-- MIGRATION v3 — Run this in Supabase SQL Editor
-- Adds: notifications table + auto-triggers
-- ============================================================


-- NOTIFICATIONS TABLE
create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  body text not null default '',
  type text not null default 'info' check (type in ('message', 'booking', 'job_status', 'new_user', 'info')),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "Users can read own notifications" on public.notifications
  for select using (auth.uid() = user_id);

create policy "Users can update own notifications" on public.notifications
  for update using (auth.uid() = user_id);

create policy "System can insert notifications" on public.notifications
  for insert with check (true);


-- TRIGGER: notify user when admin sends them a message
create or replace function public.notify_on_message()
returns trigger language plpgsql security definer as $$
begin
  insert into public.notifications (user_id, title, body, type)
  values (
    new.user_id,
    'New message from ' || new.from_name,
    new.subject,
    'message'
  );
  return new;
end;
$$;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute procedure public.notify_on_message();


-- TRIGGER: notify job owner when job status changes
create or replace function public.notify_on_job_status()
returns trigger language plpgsql security definer as $$
declare
  stage_label text;
begin
  if old.status is distinct from new.status then
    stage_label := case new.status
      when 'lead_created'   then 'Lead Created'
      when 'booking_sent'   then 'Booking Sent'
      when 'install_booked' then 'Install Booked'
      when 'no_response'    then 'No Response'
      when 'completed'      then 'Completed'
      when 'comm_paid'      then 'Commission Released'
      else new.status
    end;
    insert into public.notifications (user_id, title, body, type)
    values (
      new.user_id,
      'Job status updated',
      new.client_name || ' — status changed to ' || stage_label,
      'job_status'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists on_job_status_notify on public.jobs;
create trigger on_job_status_notify
  after update of status on public.jobs
  for each row execute procedure public.notify_on_job_status();


-- TRIGGER: notify all admins when a booking is received
create or replace function public.notify_admins_on_booking()
returns trigger language plpgsql security definer as $$
declare
  booking_type_label text;
begin
  booking_type_label := case new.booking_type
    when 'energy'  then 'Energy Advisor Call'
    when 'grant'   then 'Grant Check Call'
    when 'survey'  then 'Property Survey'
    else new.booking_type
  end;
  -- Insert notification for every admin profile
  insert into public.notifications (user_id, title, body, type)
  select id,
    'New booking received',
    new.client_name || ' booked a ' || booking_type_label,
    'booking'
  from public.profiles
  where role = 'admin';
  return new;
end;
$$;

drop trigger if exists on_booking_created on public.bookings;
create trigger on_booking_created
  after insert on public.bookings
  for each row execute procedure public.notify_admins_on_booking();


-- TRIGGER: notify all admins when a new user signs up
create or replace function public.notify_admins_on_new_user()
returns trigger language plpgsql security definer as $$
begin
  if new.role != 'admin' then
    insert into public.notifications (user_id, title, body, type)
    select id,
      'New agent signed up',
      new.name || ' from ' || new.business || ' has joined',
      'new_user'
    from public.profiles
    where role = 'admin';
  end if;
  return new;
end;
$$;

drop trigger if exists on_new_user_notify on public.profiles;
create trigger on_new_user_notify
  after insert on public.profiles
  for each row execute procedure public.notify_admins_on_new_user();
