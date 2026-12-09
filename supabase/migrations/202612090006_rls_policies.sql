-- Migration 0006: Row Level Security (RLS) helper functions and policies
-- Enforces Admin, scoped HR Manager, and Employee self-service access on the database server.

-- Helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.status = 'Active';
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'Admin'::public.app_role, false);
$$;

CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id
  FROM public.employees e
  WHERE e.profile_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.hr_has_permission(
  p_capability text,
  p_department text DEFAULT NULL,
  p_location text DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.hr_manager_permissions perm
      ON perm.profile_id = p.id
    WHERE p.id = auth.uid()
      AND p.status = 'Active'
      AND p.role = 'HR Manager'::public.app_role
      AND perm.status = 'Active'
      AND (
        (p_capability = 'employees' AND perm.can_manage_employees)
        OR (p_capability = 'attendance' AND perm.can_manage_attendance)
        OR (p_capability = 'leave' AND perm.can_approve_leave)
        OR (p_capability = 'holidays' AND perm.can_manage_holidays)
        OR (p_capability = 'payroll' AND perm.can_manage_payroll)
        OR (p_capability = 'reports' AND perm.can_view_reports)
      )
      AND (
        p_department IS NULL
        OR cardinality(perm.assigned_departments) = 0
        OR p_department = ANY(perm.assigned_departments)
      )
      AND (
        p_location IS NULL
        OR cardinality(perm.assigned_locations) = 0
        OR p_location = ANY(perm.assigned_locations)
      )
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_manager_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_check_in_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_salary_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. profiles
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin() OR public.current_user_role() = 'HR Manager'::public.app_role);

CREATE POLICY profiles_update_admin
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY profiles_update_own_safe_fields
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 2. hr_manager_permissions (Admin only; HR Manager can read own permissions)
CREATE POLICY hr_permissions_select
  ON public.hr_manager_permissions FOR SELECT
  TO authenticated
  USING (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY hr_permissions_admin_write
  ON public.hr_manager_permissions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. user_role_assignments (Admin read/write; own read)
CREATE POLICY role_assignments_select
  ON public.user_role_assignments FOR SELECT
  TO authenticated
  USING (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY role_assignments_admin_insert
  ON public.user_role_assignments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- 4. company_settings (Authenticated read; Admin write)
CREATE POLICY company_settings_select
  ON public.company_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY company_settings_admin_write
  ON public.company_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. work_schedules (Authenticated read; Admin or HR Manager write)
CREATE POLICY work_schedules_select
  ON public.work_schedules FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY work_schedules_manage
  ON public.work_schedules FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.hr_has_permission('employees'))
  WITH CHECK (public.is_admin() OR public.hr_has_permission('employees'));

-- 6. employees (Admin full; HR Manager scoped; Employee self-only)
CREATE POLICY employees_select
  ON public.employees FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR profile_id = auth.uid()
    OR public.hr_has_permission('employees', department, location)
    OR public.hr_has_permission('attendance', department, location)
    OR public.hr_has_permission('leave', department, location)
    OR public.hr_has_permission('payroll', department, location)
  );

CREATE POLICY employees_insert
  ON public.employees FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR public.hr_has_permission('employees', department, location)
  );

CREATE POLICY employees_update
  ON public.employees FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR public.hr_has_permission('employees', department, location)
  )
  WITH CHECK (
    public.is_admin()
    OR public.hr_has_permission('employees', department, location)
  );

-- 7. employee_check_in_credentials (Employee self or Admin only)
CREATE POLICY check_in_credentials_select
  ON public.employee_check_in_credentials FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

CREATE POLICY check_in_credentials_upsert_self_or_admin
  ON public.employee_check_in_credentials FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  )
  WITH CHECK (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

-- 8. holidays (Authenticated read; Admin or HR Manager with holiday permission write)
CREATE POLICY holidays_select
  ON public.holidays FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY holidays_manage
  ON public.holidays FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.hr_has_permission('holidays'))
  WITH CHECK (public.is_admin() OR public.hr_has_permission('holidays'));

-- 9. attendance_records (Admin full; HR Manager scoped; Employee own check-in/out & read)
CREATE POLICY attendance_select
  ON public.attendance_records FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = attendance_records.employee_id
        AND public.hr_has_permission('attendance', e.department, e.location)
    )
  );

CREATE POLICY attendance_insert
  ON public.attendance_records FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = attendance_records.employee_id
        AND public.hr_has_permission('attendance', e.department, e.location)
    )
  );

CREATE POLICY attendance_update
  ON public.attendance_records FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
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

-- 10. leave_policies (Authenticated read; Admin write)
CREATE POLICY leave_policies_select
  ON public.leave_policies FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY leave_policies_admin_write
  ON public.leave_policies FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 11. leave_balances (Employee own read; Admin/HR scoped read/write)
CREATE POLICY leave_balances_select
  ON public.leave_balances FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_balances.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

CREATE POLICY leave_balances_manage
  ON public.leave_balances FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_balances.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_balances.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

-- 12. leave_requests (Employee own submit/cancel; Admin/HR scoped approve/reject)
CREATE POLICY leave_requests_select
  ON public.leave_requests FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_requests.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

CREATE POLICY leave_requests_insert_self_or_manager
  ON public.leave_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_requests.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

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
    OR (employee_id = public.current_employee_id() AND status IN ('Pending', 'Cancelled'))
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_requests.employee_id
        AND public.hr_has_permission('leave', e.department, e.location)
    )
  );

-- 13. employee_salary_structures (Employee own read; Admin/HR payroll permission write)
CREATE POLICY salary_structures_select
  ON public.employee_salary_structures FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = employee_salary_structures.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  );

CREATE POLICY salary_structures_manage
  ON public.employee_salary_structures FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = employee_salary_structures.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = employee_salary_structures.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  );

-- 14. payroll_runs (Admin or HR payroll permission)
CREATE POLICY payroll_runs_select
  ON public.payroll_runs FOR SELECT
  TO authenticated
  USING (public.is_admin() OR public.hr_has_permission('payroll'));

CREATE POLICY payroll_runs_manage
  ON public.payroll_runs FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.hr_has_permission('payroll'))
  WITH CHECK (public.is_admin() OR public.hr_has_permission('payroll'));

-- 15. payroll_records (Employee own issued payslips; Admin/HR payroll permission full)
CREATE POLICY payroll_records_select
  ON public.payroll_records FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND payslip_status = 'Issued')
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = payroll_records.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  );

CREATE POLICY payroll_records_manage
  ON public.payroll_records FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = payroll_records.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = payroll_records.employee_id
        AND public.hr_has_permission('payroll', e.department, e.location)
    )
  );

-- 16. audit_logs (Admin read-only; inserts via triggers/authenticated service)
CREATE POLICY audit_logs_admin_select
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());
