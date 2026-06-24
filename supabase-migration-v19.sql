-- Migration v19: Add suspended status, user suspend/delete RPC functions

-- Add 'suspended' to the profiles status constraint
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_status_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_status_check
  CHECK (status IN ('pending', 'approved', 'declined', 'suspended'));

-- Function: suspend a user (admin only, cannot suspend other admins)
CREATE OR REPLACE FUNCTION suspend_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  target_role text;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();
  SELECT role INTO target_role FROM profiles WHERE id = target_user_id;

  IF caller_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can suspend users';
  END IF;

  IF target_role = 'admin' THEN
    RAISE EXCEPTION 'Admins cannot suspend other admin accounts';
  END IF;

  UPDATE profiles SET status = 'suspended' WHERE id = target_user_id;
END;
$$;

-- Function: unsuspend a user back to approved (admin only)
CREATE OR REPLACE FUNCTION unsuspend_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();

  IF caller_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can unsuspend users';
  END IF;

  UPDATE profiles SET status = 'approved' WHERE id = target_user_id;
END;
$$;

-- Function: delete a user account
-- Rules:
--   - Users can always delete their own account
--   - Admins can delete non-admin users
--   - Admins CANNOT delete other admin accounts (only their own)
CREATE OR REPLACE FUNCTION delete_user_account(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id  uuid := auth.uid();
  caller_role text;
  target_role text;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = caller_id;
  SELECT role INTO target_role FROM profiles WHERE id = target_user_id;

  -- Self-deletion is always allowed (user or admin deleting own account)
  IF caller_id = target_user_id THEN
    DELETE FROM auth.users WHERE id = target_user_id;
    RETURN;
  END IF;

  -- Admin deleting another user
  IF caller_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can delete other users';
  END IF;

  IF target_role = 'admin' THEN
    RAISE EXCEPTION 'Admins cannot delete other admin accounts';
  END IF;

  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

-- Grant execute to authenticated users (RLS enforced inside the functions)
GRANT EXECUTE ON FUNCTION suspend_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION unsuspend_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION delete_user_account(uuid) TO authenticated;
