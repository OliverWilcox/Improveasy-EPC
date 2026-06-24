-- Replace MAX+1 ticket_ref generation with a SEQUENCE (atomic, no race conditions)
-- The advisory lock approach in v20 is unreliable under PgBouncer transaction pooling
-- because session-level state (including advisory locks) is not guaranteed to persist.

CREATE SEQUENCE IF NOT EXISTS ticket_ref_seq START 1;

-- Seed the sequence to the current max so existing refs are not duplicated
SELECT setval(
  'ticket_ref_seq',
  COALESCE(
    MAX(CAST(SPLIT_PART(ticket_ref, '-', 3) AS INT)),
    0
  )
)
FROM support_tickets
WHERE ticket_ref ~ '^TK-[0-9]{4}-[0-9]+$';

CREATE OR REPLACE FUNCTION public.generate_ticket_ref()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  seq_num INT;
BEGIN
  seq_num := nextval('ticket_ref_seq');
  NEW.ticket_ref := 'TK-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_num::TEXT, 4, '0');
  RETURN NEW;
END;
$$;
