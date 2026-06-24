-- Link ticket reply messages back to their source ticket
alter table messages add column if not exists ticket_id uuid references support_tickets(id) on delete set null;
