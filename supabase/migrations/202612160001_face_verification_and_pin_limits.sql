-- Add face enrollment timestamp, PIN attempt lockout columns, and single-use liveness challenges

ALTER TABLE public.employee_check_in_credentials
  ADD COLUMN IF NOT EXISTS face_enrolled_at timestamptz,
  ADD COLUMN IF NOT EXISTS pin_failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;

ALTER TABLE public.employee_check_in_credentials
  DROP CONSTRAINT IF EXISTS check_in_credentials_pin_attempts_non_negative;

ALTER TABLE public.employee_check_in_credentials
  ADD CONSTRAINT check_in_credentials_pin_attempts_non_negative
  CHECK (pin_failed_attempts >= 0);

CREATE TABLE IF NOT EXISTS public.face_verification_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  issued_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nonce text NOT NULL,
  challenge_type text NOT NULL CHECK (challenge_type IN ('blink', 'turn-left', 'turn-right', 'nod')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_face_verification_challenges_employee_expires
  ON public.face_verification_challenges (employee_id, expires_at DESC);

ALTER TABLE public.face_verification_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS face_challenges_select ON public.face_verification_challenges;
CREATE POLICY face_challenges_select
  ON public.face_verification_challenges FOR SELECT
  TO authenticated
  USING (
    issued_by = auth.uid()
    OR public.is_admin()
    OR employee_id = public.current_employee_id()
  );

DROP POLICY IF EXISTS face_challenges_insert ON public.face_verification_challenges;
CREATE POLICY face_challenges_insert
  ON public.face_verification_challenges FOR INSERT
  TO authenticated
  WITH CHECK (
    issued_by = auth.uid()
    AND (
      public.is_admin()
      OR employee_id = public.current_employee_id()
      OR public.current_user_role() = 'HR Manager'::public.app_role
    )
  );

DROP POLICY IF EXISTS face_challenges_update ON public.face_verification_challenges;
CREATE POLICY face_challenges_update
  ON public.face_verification_challenges FOR UPDATE
  TO authenticated
  USING (
    issued_by = auth.uid()
    OR public.is_admin()
    OR employee_id = public.current_employee_id()
  )
  WITH CHECK (
    issued_by = auth.uid()
    OR public.is_admin()
    OR employee_id = public.current_employee_id()
  );
