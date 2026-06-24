-- Create message_replies table for two-way messaging
create table if not exists public.message_replies (
  id uuid default gen_random_uuid() primary key,
  message_id uuid references public.messages(id) on delete cascade not null,
  from_user_id uuid references public.profiles(id) on delete cascade not null,
  from_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.message_replies enable row level security;

-- Drop existing policies before recreating (idempotent)
drop policy if exists "Admins can manage all replies" on public.message_replies;
drop policy if exists "Users can view relevant replies" on public.message_replies;
drop policy if exists "Users can insert own replies" on public.message_replies;

-- Admins see and manage all replies
create policy "Admins can manage all replies" on public.message_replies
  for all using (public.is_admin()) with check (public.is_admin());

-- Users see: their own replies, admin replies (to anything), and all replies on their direct messages
create policy "Users can view relevant replies" on public.message_replies
  for select using (
    from_user_id = auth.uid()
    or exists (
      select 1 from public.messages m
      where m.id = message_id and m.user_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles p
      where p.id = from_user_id and p.role = 'admin'
    )
  );

-- Users can only insert replies as themselves
create policy "Users can insert own replies" on public.message_replies
  for insert with check (from_user_id = auth.uid());
