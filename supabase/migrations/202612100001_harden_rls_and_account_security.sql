-- Migration 202612100001: Harden RLS policies, prevent privilege escalation, and protect employee account management
-- PulseHR PostgreSQL / Supabase security hardening

-- 1. Harden handle_new_user() so client-supplied raw_user_meta_data cannot self-assign Admin or HR Manager roles.
-- Only raw_app_meta_data (writable only by service_role / Supabase Admin API) can provision elevated roles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_role public.app_role;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'user@pulsehr.lk'), '@', 1)
  );

  v_role := CASE
    WHEN (NEW.raw_app_meta_data ->> 'role') IN ('Admin', 'HR Manager', 'Employee')
      THEN (NEW.raw_app_meta_data ->> 'role')::public.app_role
    ELSE 'Employee'::public.app_role
  END;

  INSERT INTO public.profiles (id, email, full_name, role, status)
  VALUES (NEW.id, lower(trim(NEW.email)), v_full_name, v_role, 'Active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_role_assignments (profile_id, previous_role, new_role, reason)
  VALUES (NEW.id, NULL, v_role, 'Initial account provisioning');

  RETURN NEW;
END;
$$;

-- 2. Harden profiles RLS policies and prevent self-escalation via trigger
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.employees e
      WHERE e.profile_id = profiles.id
        AND public.hr_has_permission('employees', e.department, e.location)
    )
  );

DROP POLICY IF EXISTS profiles_update_own_safe_fields ON public.profiles;
CREATE POLICY profiles_update_own_safe_fields
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND status = 'Active')
  WITH CHECK (
    id = auth.uid()
    AND status = 'Active'
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND email = (SELECT p.email FROM public.profiles p WHERE p.id = auth.uid())
    AND deactivated_at IS NOT DISTINCT FROM (SELECT p.deactivated_at FROM public.profiles p WHERE p.id = auth.uid())
    AND deactivated_by IS NOT DISTINCT FROM (SELECT p.deactivated_by FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE OR REPLACE FUNCTION public.prevent_unauthorized_profile_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow postgres / service_role (where auth.uid() is NULL) and active Admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Cannot change profile id';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only Admin may change user roles';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.deactivated_at IS DISTINCT FROM OLD.deactivated_at
       OR NEW.deactivated_by IS DISTINCT FROM OLD.deactivated_by THEN
      RAISE EXCEPTION 'Only Admin may activate or deactivate user accounts';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Only Admin may change account email';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_unauthorized_mutation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_unauthorized_mutation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unauthorized_profile_mutation();

-- 3. Prevent unauthorized employee account management (linking/modifying Admin accounts)
DROP POLICY IF EXISTS employees_update ON public.employees;
CREATE POLICY employees_update
  ON public.employees FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (
      public.hr_has_permission('employees', department, location)
      AND NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = employees.profile_id
          AND p.role = 'Admin'::public.app_role
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.hr_has_permission('employees', department, location)
      AND NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = employees.profile_id
          AND p.role = 'Admin'::public.app_role
      )
    )
  );

CREATE OR REPLACE FUNCTION public.prevent_unauthorized_employee_account_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target_role public.app_role;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.profile_id IS DISTINCT FROM OLD.profile_id THEN
      RAISE EXCEPTION 'Only Admin may link or unlink user accounts on employee records';
    END IF;

    IF OLD.profile_id IS NOT NULL THEN
      SELECT p.role INTO v_target_role
      FROM public.profiles p
      WHERE p.id = OLD.profile_id;

      IF v_target_role = 'Admin'::public.app_role THEN
        RAISE EXCEPTION 'Only Admin may modify an Admin employee record';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_employees_prevent_unauthorized_account_link ON public.employees;
CREATE TRIGGER trg_employees_prevent_unauthorized_account_link
  BEFORE UPDATE ON public.employees
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unauthorized_employee_account_link();

-- 4. Scope work_schedules management by location for HR Managers
DROP POLICY IF EXISTS work_schedules_manage ON public.work_schedules;
CREATE POLICY work_schedules_manage
  ON public.work_schedules FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR public.hr_has_permission('employees', NULL, location)
  )
  WITH CHECK (
    public.is_admin()
    OR public.hr_has_permission('employees', NULL, location)
  );

-- 5. Prevent Employees from tampering with attendance status/check-in times on UPDATE
DROP POLICY IF EXISTS attendance_update ON public.attendance_records;
CREATE POLICY attendance_update
  ON public.attendance_records FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND check_out_at IS NULL)
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = attendance_records.employee_id
        AND public.hr_has_permission('attendance', e.department, e.location)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = attendance_records.employee_id
        AND public.hr_has_permission('attendance', e.department, e.location)
    )
  );

CREATE OR REPLACE FUNCTION public.prevent_attendance_tampering()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dept text;
  v_loc text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    SELECT e.department, e.location INTO v_dept, v_loc
    FROM public.employees e
    WHERE e.id = OLD.employee_id;

    IF NOT public.hr_has_permission('attendance', v_dept, v_loc) THEN
      -- Employee self-service check-out only: cannot alter check-in, status, or verification flags
      IF NEW.employee_id IS DISTINCT FROM OLD.employee_id
         OR NEW.attendance_date IS DISTINCT FROM OLD.attendance_date
         OR NEW.check_in_at IS DISTINCT FROM OLD.check_in_at
         OR NEW.check_in_method IS DISTINCT FROM OLD.check_in_method
         OR NEW.status IS DISTINCT FROM OLD.status
         OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
         OR NEW.late_minutes IS DISTINCT FROM OLD.late_minutes THEN
        RAISE EXCEPTION 'Employees may only record check-out time on their own attendance';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_prevent_tampering ON public.attendance_records;
CREATE TRIGGER trg_attendance_prevent_tampering
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_attendance_tampering();

-- 6. Tighten leave_requests_update so Employees can only cancel Pending requests without forging approval metadata
DROP POLICY IF EXISTS leave_requests_update ON public.leave_requests;
CREATE POLICY leave_requests_update
  ON public.leave_requests FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND status = 'Pending')
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_requests.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      employee_id = public.current_employee_id()
      AND status = 'Cancelled'
      AND approved_by IS NULL
      AND approved_at IS NULL
      AND decision_note IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_requests.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

-- 7. Automatic immutable audit logging for role and account status changes
CREATE OR REPLACE FUNCTION public.audit_profile_security_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role public.app_role;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT p.role INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = auth.uid();

    INSERT INTO public.audit_logs (
      actor_profile_id,
      actor_role,
      action,
      entity_type,
      entity_id,
      metadata
    )
    VALUES (
      auth.uid(),
      v_actor_role,
      CASE
        WHEN NEW.role IS DISTINCT FROM OLD.role THEN 'profile.role_changed'
        ELSE 'profile.status_changed'
      END,
      'profiles',
      NEW.id,
      jsonb_build_object(
        'previous_role', OLD.role,
        'new_role', NEW.role,
        'previous_status', OLD.status,
        'new_status', NEW.status
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_profile_security_changes ON public.profiles;
CREATE TRIGGER trg_audit_profile_security_changes
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_profile_security_changes();
