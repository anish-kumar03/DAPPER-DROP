-- Phase 04 Migration 06: Auth Identity Synchronization, Duplicate Guards & Account Deletion Requests

-- Normalize Supabase GoTrue phone strings (which may omit the leading '+') to strict E.164
CREATE OR REPLACE FUNCTION public.normalize_phone_e164(raw_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN NULLIF(regexp_replace(COALESCE(raw_phone, ''), '\s+', '', 'g'), '') IS NULL THEN NULL
    WHEN left(regexp_replace(raw_phone, '\s+', '', 'g'), 1) = '+'
      THEN regexp_replace(raw_phone, '\s+', '', 'g')
    ELSE '+' || regexp_replace(raw_phone, '\s+', '', 'g')
  END;
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS deletion_reason text;

-- Prevent case-variant duplicate emails or duplicate verified mobile identities
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_lower_unique_idx
  ON public.profiles (lower(email))
  WHERE email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_e164_unique_idx
  ON public.profiles (phone_e164)
  WHERE phone_e164 IS NOT NULL;

-- Backfill verification/phone fields for any pre-existing auth.users rows
UPDATE public.profiles p
SET
  email = COALESCE(p.email, NULLIF(lower(trim(u.email)), '')),
  phone_e164 = COALESCE(p.phone_e164, public.normalize_phone_e164(u.phone)),
  email_verified_at = COALESCE(p.email_verified_at, u.email_confirmed_at),
  phone_verified_at = COALESCE(p.phone_verified_at, u.phone_confirmed_at),
  last_sign_in_at = COALESCE(p.last_sign_in_at, u.last_sign_in_at)
FROM auth.users u
WHERE u.id = p.id;

-- Protect server-managed identity and moderation columns from direct client mutation
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR auth.role() = 'service_role' OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only administrators may modify profile status.';
  END IF;

  IF NEW.email IS DISTINCT FROM OLD.email
     OR NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164
     OR NEW.email_verified_at IS DISTINCT FROM OLD.email_verified_at
     OR NEW.phone_verified_at IS DISTINCT FROM OLD.phone_verified_at
     OR NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at
     OR NEW.deletion_requested_at IS DISTINCT FROM OLD.deletion_requested_at
     OR NEW.deletion_reason IS DISTINCT FROM OLD.deletion_reason THEN
    RAISE EXCEPTION 'Identity verification and deletion metadata must be updated through verified auth workflows.';
  END IF;

  RETURN NEW;
END;
$$;

-- Synchronize newly created auth.users rows (Email OTP or Mobile +91 OTP) with profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_phone text;
  v_full_name text;
BEGIN
  v_email := NULLIF(lower(trim(COALESCE(NEW.email, ''))), '');
  v_phone := public.normalize_phone_e164(NEW.phone);
  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');

  INSERT INTO public.profiles (
    id,
    email,
    phone_e164,
    full_name,
    email_verified_at,
    phone_verified_at,
    last_sign_in_at
  )
  VALUES (
    NEW.id,
    v_email,
    v_phone,
    v_full_name,
    NEW.email_confirmed_at,
    NEW.phone_confirmed_at,
    NEW.last_sign_in_at
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    phone_e164 = COALESCE(EXCLUDED.phone_e164, public.profiles.phone_e164),
    full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
    email_verified_at = COALESCE(EXCLUDED.email_verified_at, public.profiles.email_verified_at),
    phone_verified_at = COALESCE(EXCLUDED.phone_verified_at, public.profiles.phone_verified_at),
    last_sign_in_at = COALESCE(EXCLUDED.last_sign_in_at, public.profiles.last_sign_in_at);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'USER')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Synchronize verified auth updates (Email/Phone verification, sign-in timestamps)
CREATE OR REPLACE FUNCTION public.handle_user_identity_updated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_phone text;
  v_meta_name text;
BEGIN
  v_email := NULLIF(lower(trim(COALESCE(NEW.email, ''))), '');
  v_phone := public.normalize_phone_e164(NEW.phone);
  v_meta_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');

  UPDATE public.profiles
  SET
    email = COALESCE(v_email, email),
    phone_e164 = COALESCE(v_phone, phone_e164),
    full_name = COALESCE(full_name, v_meta_name),
    email_verified_at = COALESCE(NEW.email_confirmed_at, email_verified_at),
    phone_verified_at = COALESCE(NEW.phone_confirmed_at, phone_verified_at),
    last_sign_in_at = COALESCE(NEW.last_sign_in_at, last_sign_in_at)
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF email, email_confirmed_at, phone, phone_confirmed_at, last_sign_in_at, raw_user_meta_data
  ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_user_identity_updated();

-- ============================================================================
-- ACCOUNT DELETION REQUEST WORKFLOW
-- ============================================================================

CREATE TABLE public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text CHECK (reason IS NULL OR char_length(trim(reason)) <= 500),
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX account_deletion_requests_one_pending_idx
  ON public.account_deletion_requests(user_id)
  WHERE status = 'PENDING';

CREATE INDEX account_deletion_requests_user_idx
  ON public.account_deletion_requests(user_id, created_at DESC);

CREATE TRIGGER account_deletion_requests_set_updated_at
  BEFORE UPDATE ON public.account_deletion_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.guard_account_deletion_request_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'PENDING' OR NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Users may only submit a PENDING account deletion request.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'PENDING' OR NEW.status <> 'CANCELLED' THEN
      RAISE EXCEPTION 'Users may only cancel their own PENDING deletion request.';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER account_deletion_requests_guard
  BEFORE INSERT OR UPDATE ON public.account_deletion_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_account_deletion_request_mutation();

CREATE OR REPLACE FUNCTION public.sync_profile_deletion_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'PENDING' THEN
    UPDATE public.profiles
    SET
      deletion_requested_at = NEW.requested_at,
      deletion_reason = NEW.reason
    WHERE id = NEW.user_id;
  ELSIF NEW.status IN ('CANCELLED', 'REJECTED') THEN
    UPDATE public.profiles
    SET
      deletion_requested_at = NULL,
      deletion_reason = NULL
    WHERE id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER account_deletion_requests_sync_profile
  AFTER INSERT OR UPDATE OF status ON public.account_deletion_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_deletion_status();

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "account_deletion_requests_select_own_or_admin"
  ON public.account_deletion_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "account_deletion_requests_insert_own_pending"
  ON public.account_deletion_requests FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'PENDING');

CREATE POLICY "account_deletion_requests_cancel_own_pending"
  ON public.account_deletion_requests FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'PENDING')
  WITH CHECK (auth.uid() = user_id AND status = 'CANCELLED');

CREATE POLICY "account_deletion_requests_admin_manage"
  ON public.account_deletion_requests FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));
