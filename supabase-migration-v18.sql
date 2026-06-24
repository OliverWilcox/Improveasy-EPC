-- Migration v18: Stage timestamps, EPC ratings on jobs, ticket refs, archived messages,
--               admin notes on jobs, no_response + closed inbox triggers, expanded notification types

-- 1. jobs — new columns
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS admin_notes        TEXT,
  ADD COLUMN IF NOT EXISTS current_epc_rating  TEXT,
  ADD COLUMN IF NOT EXISTS potential_epc_rating TEXT,
  ADD COLUMN IF NOT EXISTS stage_timestamps    JSONB NOT NULL DEFAULT '{}';

-- Allow admins to update all jobs (needed for admin_notes, status changes)
DROP POLICY IF EXISTS "Admins can update all jobs" ON jobs;
CREATE POLICY "Admins can update all jobs" ON jobs
  FOR UPDATE USING (public.is_admin());

-- 2. support_tickets — ticket ref + job link
ALTER TABLE support_tickets
  ADD COLUMN IF NOT EXISTS ticket_ref TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS job_id     UUID REFERENCES jobs(id) ON DELETE SET NULL;

-- Auto-generate ticket_ref on insert (format: TK-YYYY-NNNN)
CREATE OR REPLACE FUNCTION public.generate_ticket_ref()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  seq_num  INT;
  new_ref  TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SPLIT_PART(ticket_ref, '-', 3) AS INT)), 0) + 1
    INTO seq_num
    FROM support_tickets
    WHERE ticket_ref LIKE 'TK-' || TO_CHAR(NOW(), 'YYYY') || '-%';

  new_ref := 'TK-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_num::TEXT, 4, '0');
  NEW.ticket_ref := new_ref;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_ticket_ref ON support_tickets;
CREATE TRIGGER set_ticket_ref
  BEFORE INSERT ON support_tickets
  FOR EACH ROW
  WHEN (NEW.ticket_ref IS NULL)
  EXECUTE PROCEDURE public.generate_ticket_ref();

-- Backfill existing tickets that have no ref
DO $$
DECLARE
  r RECORD;
  seq_num INT := 1;
BEGIN
  FOR r IN SELECT id FROM support_tickets WHERE ticket_ref IS NULL ORDER BY created_at LOOP
    UPDATE support_tickets
      SET ticket_ref = 'TK-2026-' || LPAD(seq_num::TEXT, 4, '0')
      WHERE id = r.id;
    seq_num := seq_num + 1;
  END LOOP;
END;
$$;

-- 3. messages — archived flag
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;

-- Users can archive own messages
DROP POLICY IF EXISTS "Users can archive own messages" ON messages;
CREATE POLICY "Users can archive own messages" ON messages
  FOR UPDATE USING (auth.uid() = user_id);

-- 4. notifications — extend type check to include all types used in app
ALTER TABLE notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('message', 'booking', 'job_status', 'commission', 'comm_paid', 'new_user', 'info', 'support', 'no_response', 'closed'));

-- 5. Update job-status trigger to also stamp stage_timestamps JSONB
CREATE OR REPLACE FUNCTION public.notify_on_job_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  stage_label TEXT;
  ts_key      TEXT;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    stage_label := CASE NEW.status
      WHEN 'lead_created'   THEN 'Lead Created'
      WHEN 'booking_sent'   THEN 'Booking Sent'
      WHEN 'install_booked' THEN 'Install Booked'
      WHEN 'no_response'    THEN 'No Response'
      WHEN 'completed'      THEN 'Completed'
      WHEN 'comm_paid'      THEN 'Commission Released'
      WHEN 'closed'         THEN 'Closed'
      ELSE NEW.status
    END;

    -- Stamp the timestamp for this stage
    ts_key := NEW.status;
    NEW.stage_timestamps := COALESCE(NEW.stage_timestamps, '{}'::JSONB)
      || JSONB_BUILD_OBJECT(ts_key, NOW()::TEXT);

    -- In-app notification
    INSERT INTO notifications (user_id, title, body, type)
    VALUES (
      NEW.user_id,
      'Job status updated',
      NEW.client_name || ' — ' || stage_label,
      'job_status'
    );

    -- ── No Response: send an inbox message to the assessor ──────────────────
    IF NEW.status = 'no_response' THEN
      INSERT INTO messages (user_id, from_name, subject, body, type)
      VALUES (
        NEW.user_id,
        'Improveasy Admin',
        'No Response — ' || NEW.client_name,
        E'We wanted to let you know that we\'ve been unable to make contact with the resident at the property you recently registered:\n\n'
          || 'Resident: ' || NEW.client_name || E'\n'
          || 'Address: '  || NEW.address     || E'\n'
          || 'Phone: '    || NEW.client_phone || E'\n\n'
          || E'As you visited this property and have an existing relationship with the resident, you may be in the best position to re-engage them. If you\'re able to speak with them directly and they\'d still like to proceed, please ask them to expect a call from our team and let us know by raising a support ticket in the app — we\'ll then make another attempt to contact them.\n\n'
          || E'Please note:\n'
          || E'• This job will remain in your pipeline for 30 days\n'
          || E'• If no contact is made within this period the job will be marked as closed\n'
          || E'• No commission will be payable on closed jobs\n'
          || E'• If the resident re-engages after closure please re-register the property\n\n'
          || E'We don\'t want you to lose out on commission — so if there\'s anything we can do to help progress this job please don\'t hesitate to get in touch.\n\n'
          || E'📞 Call us: 0800 024 8505\n'
          || E'📧 Email us: app@improveasy.com\n'
          || E'💬 Raise a support ticket directly in the app\n\n'
          || 'Thanks for your continued work with Improveasy.',
        'info'
      );
    END IF;

    -- ── Closed: send an inbox message to the assessor ───────────────────────
    IF NEW.status = 'closed' THEN
      INSERT INTO messages (user_id, from_name, subject, body, type)
      VALUES (
        NEW.user_id,
        'Improveasy Admin',
        'Job Closed — ' || NEW.client_name,
        E'We\'re writing to let you know that the following job has been closed on the Improveasy platform:\n\n'
          || 'Resident: ' || NEW.client_name || E'\n'
          || 'Address: '  || NEW.address     || E'\n'
          || 'Phone: '    || NEW.client_phone || E'\n\n'
          || COALESCE(
               'Reason for closure: ' || NEW.admin_notes || E'\n\n',
               ''
             )
          || E'Unfortunately as this job has been closed no commission will be payable for this referral.\n\n'
          || E'If you believe this has been closed in error or would like to discuss further please don\'t hesitate to contact our team:\n\n'
          || E'📞 Call us: 0800 024 8505\n'
          || E'📧 Email us: app@improveasy.com\n'
          || E'💬 Raise a support ticket directly in the app\n\n'
          || E'Can this job be re-opened?\n'
          || E'If circumstances change and the resident wishes to proceed in the future please re-register the property through the app and our team will be in touch with them again.\n\n'
          || 'Thank you for your continued work with Improveasy — we look forward to working with you on future referrals.',
        'info'
      );
    END IF;

  END IF;
  RETURN NEW;
END;
$$;

-- Re-bind the trigger (BEFORE so we can mutate NEW.stage_timestamps)
DROP TRIGGER IF EXISTS on_job_status_notify ON jobs;
CREATE TRIGGER on_job_status_notify
  BEFORE UPDATE OF status ON jobs
  FOR EACH ROW EXECUTE PROCEDURE public.notify_on_job_status();

-- 6. Stamp lead_created timestamp on job insert
CREATE OR REPLACE FUNCTION public.stamp_lead_created()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  NEW.stage_timestamps := JSONB_BUILD_OBJECT('lead_created', NOW()::TEXT);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_job_insert_stamp ON jobs;
CREATE TRIGGER on_job_insert_stamp
  BEFORE INSERT ON jobs
  FOR EACH ROW EXECUTE PROCEDURE public.stamp_lead_created();

-- 7. Support ticket status change → push notification + inbox message
CREATE OR REPLACE FUNCTION public.notify_on_ticket_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  status_label TEXT;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    status_label := CASE NEW.status
      WHEN 'open'        THEN 'Open'
      WHEN 'in_progress' THEN 'In Progress'
      WHEN 'resolved'    THEN 'Resolved'
      ELSE NEW.status
    END;

    INSERT INTO notifications (user_id, title, body, type)
    VALUES (
      NEW.user_id,
      'Support ticket updated',
      'Ticket ' || COALESCE(NEW.ticket_ref, '#') || ' is now ' || status_label || ' — tap to view',
      'support'
    );

    INSERT INTO messages (user_id, from_name, subject, body, type, ticket_id)
    VALUES (
      NEW.user_id,
      'Improveasy Support',
      'Support ticket ' || COALESCE(NEW.ticket_ref, '') || ' updated',
      'Your support ticket ' || COALESCE(NEW.ticket_ref, '') || ' has been updated — status is now ' || status_label || '. Log in to the app to view the latest response.',
      'info',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ticket_status_change ON support_tickets;
CREATE TRIGGER on_ticket_status_change
  AFTER UPDATE OF status ON support_tickets
  FOR EACH ROW EXECUTE PROCEDURE public.notify_on_ticket_update();
