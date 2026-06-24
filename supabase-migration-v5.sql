-- message_replies: stores user replies to admin messages
create table if not exists message_replies (
  id           uuid default gen_random_uuid() primary key,
  message_id   uuid references messages(id) on delete cascade not null,
  from_user_id uuid references profiles(id) on delete cascade not null,
  from_name    text not null,
  body         text not null,
  created_at   timestamptz default now() not null
);

alter table message_replies enable row level security;

-- Users can see and insert replies for their own messages
create policy "Users manage own replies" on message_replies
  for all using (from_user_id = auth.uid());

-- Admins see all replies
create policy "Admins see all replies" on message_replies
  for all using (
    exists (select 1 from profiles where id = auth.uid() and role = 'admin')
  );
