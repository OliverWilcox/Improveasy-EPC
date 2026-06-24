-- Broadcast messages: user_id IS NULL = visible to all users
-- messages.user_id is already nullable, just update the RLS select policy

drop policy if exists "Users can view own messages" on public.messages;

create policy "Users can view own messages" on public.messages
  for select using (auth.uid() = user_id OR user_id IS NULL);
