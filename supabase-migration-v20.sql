-- Fix race condition in ticket_ref generation
-- The original function used SELECT MAX(...)+1 which fails under concurrent inserts
-- because two transactions can read the same MAX before either commits.
-- Solution: pg_advisory_xact_lock serialises the critical section per transaction.

CREATE OR REPLACE FUNCTION public.generate_ticket_ref()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  seq_num  INT;
  new_ref  TEXT;
BEGIN
  -- Serialize concurrent ticket inserts so no two transactions can read MAX simultaneously
  PERFORM pg_advisory_xact_lock(hashtext('ticket_ref_gen'));

  SELECT COALESCE(MAX(CAST(SPLIT_PART(ticket_ref, '-', 3) AS INT)), 0) + 1
    INTO seq_num
    FROM support_tickets
    WHERE ticket_ref LIKE 'TK-' || TO_CHAR(NOW(), 'YYYY') || '-%';

  new_ref := 'TK-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_num::TEXT, 4, '0');
  NEW.ticket_ref := new_ref;
  RETURN NEW;
END;
$$;
