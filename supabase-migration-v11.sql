-- Support Tickets
create table if not exists support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references profiles(id) on delete cascade not null,
  title       text not null,
  category    text not null,
  description text not null,
  status      text not null default 'open',  -- open | in_progress | resolved
  created_at  timestamptz not null default now()
);

alter table support_tickets enable row level security;

-- Users can see and create their own tickets
create policy "users_own_tickets" on support_tickets
  for all using (user_id = auth.uid());

-- Admins can see and update all tickets
create policy "admins_all_tickets" on support_tickets
  for all using (
    exists (select 1 from profiles where id = auth.uid() and role = 'admin')
  );
