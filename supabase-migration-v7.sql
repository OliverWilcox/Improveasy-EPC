-- Only send the "pending approval" welcome message for regular users, not admin accounts
create or replace function public.send_welcome_message()
returns trigger language plpgsql security definer as $$
begin
  if new.role = 'user' then
    insert into public.messages (user_id, from_name, subject, body)
    values (
      new.id,
      'Improveasy Admin',
      'Welcome to Improveasy!',
      'Hi ' || new.name || E',\n\nWelcome to the Improveasy platform!\n\nYour account is currently pending approval. Our team will review your application and get back to you shortly.\n\nOnce approved, you''ll be able to register properties, generate energy reports, and start earning commission.\n\nIf you have any questions in the meantime, please don''t hesitate to get in touch.\n\nBest regards,\nThe Improveasy Team'
    );
  end if;
  return new;
end;
$$;
