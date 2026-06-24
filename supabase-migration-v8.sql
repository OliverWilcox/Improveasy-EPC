-- Fix notify_on_message trigger to skip broadcast messages (user_id IS NULL)
create or replace function public.notify_on_message()
returns trigger language plpgsql security definer as $$
begin
  if new.user_id is not null then
    insert into public.notifications (user_id, title, body, type)
    values (
      new.user_id,
      'New message from ' || new.from_name,
      new.subject,
      'message'
    );
  end if;
  return new;
end;
$$;
