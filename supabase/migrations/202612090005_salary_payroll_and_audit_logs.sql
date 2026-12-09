-- Migration 0005: Salary structures, payroll runs, payslip records, and immutable audit logs
-- PulseHR PostgreSQL / Supabase schema

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payroll_run_status') THEN
    CREATE TYPE public.payroll_run_status AS ENUM ('Draft', 'Approved', 'Paid');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payslip_status') THEN
    CREATE TYPE public.payslip_status AS ENUM ('Draft', 'Pending', 'Issued');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE public.payment_method AS ENUM ('Bank Transfer', 'Cheque');
  END IF;
END
$$;

-- Employee salary structures (versioned by effective dates to preserve salary history)
CREATE TABLE public.employee_salary_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  currency char(3) NOT NULL DEFAULT 'LKR',
  basic_salary numeric(12,2) NOT NULL,
  allowances jsonb NOT NULL DEFAULT '[]'::jsonb,
  fixed_deductions jsonb NOT NULL DEFAULT '[]'::jsonb,
  bank_name text,
  bank_account_masked text,
  payment_method public.payment_method NOT NULL DEFAULT 'Bank Transfer',
  epf_applicable boolean NOT NULL DEFAULT true,
  etf_applicable boolean NOT NULL DEFAULT true,
  effective_from date NOT NULL,
  effective_to date,
  status public.record_status NOT NULL DEFAULT 'Active',
  created_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT salary_structures_basic_non_negative CHECK (basic_salary >= 0),
  CONSTRAINT salary_structures_effective_range CHECK (
    effective_to IS NULL OR effective_to >= effective_from
  )
);

CREATE TRIGGER trg_employee_salary_structures_updated_at
  BEFORE UPDATE ON public.employee_salary_structures
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX uq_salary_structure_active_employee
  ON public.employee_salary_structures(employee_id)
  WHERE status = 'Active' AND effective_to IS NULL;

CREATE INDEX idx_salary_structures_employee_effective
  ON public.employee_salary_structures(employee_id, effective_from DESC);

-- Monthly / periodic payroll runs
CREATE TABLE public.payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_code text NOT NULL,
  month_label text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  pay_date date NOT NULL,
  status public.payroll_run_status NOT NULL DEFAULT 'Draft',
  working_days integer NOT NULL DEFAULT 0,
  holiday_count integer NOT NULL DEFAULT 0,
  headcount integer NOT NULL DEFAULT 0,
  total_basic numeric(14,2) NOT NULL DEFAULT 0,
  total_allowances numeric(14,2) NOT NULL DEFAULT 0,
  total_attendance_adjustments numeric(14,2) NOT NULL DEFAULT 0,
  total_deductions numeric(14,2) NOT NULL DEFAULT 0,
  total_gross numeric(14,2) NOT NULL DEFAULT 0,
  total_net numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_at timestamptz,
  paid_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_runs_code_unique UNIQUE (run_code),
  CONSTRAINT payroll_runs_period_order CHECK (period_end >= period_start),
  CONSTRAINT payroll_runs_counts_non_negative CHECK (
    working_days >= 0 AND holiday_count >= 0 AND headcount >= 0
  ),
  CONSTRAINT payroll_runs_totals_non_negative CHECK (
    total_basic >= 0 AND total_allowances >= 0 AND total_deductions >= 0
    AND total_gross >= 0 AND total_net >= 0
  ),
  CONSTRAINT payroll_runs_approval_consistency CHECK (
    status = 'Draft' OR approved_at IS NOT NULL
  )
);

CREATE TRIGGER trg_payroll_runs_updated_at
  BEFORE UPDATE ON public.payroll_runs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_payroll_runs_period_desc
  ON public.payroll_runs(period_start DESC, status);

-- Individual employee payslip records (historical snapshot per payroll run)
CREATE TABLE public.payroll_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id uuid NOT NULL REFERENCES public.payroll_runs(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  salary_structure_id uuid REFERENCES public.employee_salary_structures(id) ON DELETE RESTRICT,
  employee_code_snapshot text NOT NULL,
  full_name_snapshot text NOT NULL,
  department_snapshot text NOT NULL,
  job_title_snapshot text NOT NULL,
  employee_status_snapshot public.record_status NOT NULL,
  bank_name text,
  bank_account_masked text,
  payment_method public.payment_method NOT NULL DEFAULT 'Bank Transfer',
  basic_salary numeric(12,2) NOT NULL,
  allowances jsonb NOT NULL DEFAULT '[]'::jsonb,
  allowances_total numeric(12,2) NOT NULL DEFAULT 0,
  present_days integer NOT NULL DEFAULT 0,
  paid_leave_days numeric(5,2) NOT NULL DEFAULT 0,
  holiday_days_excluded integer NOT NULL DEFAULT 0,
  unpaid_absence_days numeric(5,2) NOT NULL DEFAULT 0,
  late_arrivals integer NOT NULL DEFAULT 0,
  attendance_adjustment_amount numeric(12,2) NOT NULL DEFAULT 0,
  attendance_adjustment_note text,
  deductions jsonb NOT NULL DEFAULT '[]'::jsonb,
  deductions_total numeric(12,2) NOT NULL DEFAULT 0,
  epf_employee_amount numeric(12,2) NOT NULL DEFAULT 0,
  epf_employer_amount numeric(12,2) NOT NULL DEFAULT 0,
  etf_employer_amount numeric(12,2) NOT NULL DEFAULT 0,
  gross_salary numeric(12,2) NOT NULL DEFAULT 0,
  net_salary numeric(12,2) NOT NULL DEFAULT 0,
  payslip_status public.payslip_status NOT NULL DEFAULT 'Draft',
  issued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_records_run_employee_unique UNIQUE (payroll_run_id, employee_id),
  CONSTRAINT payroll_records_amounts_non_negative CHECK (
    basic_salary >= 0
    AND allowances_total >= 0
    AND deductions_total >= 0
    AND epf_employee_amount >= 0
    AND epf_employer_amount >= 0
    AND etf_employer_amount >= 0
    AND gross_salary >= 0
    AND net_salary >= 0
  ),
  CONSTRAINT payroll_records_attendance_non_negative CHECK (
    present_days >= 0
    AND paid_leave_days >= 0
    AND holiday_days_excluded >= 0
    AND unpaid_absence_days >= 0
    AND late_arrivals >= 0
  )
);

CREATE TRIGGER trg_payroll_records_updated_at
  BEFORE UPDATE ON public.payroll_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_payroll_records_run_id
  ON public.payroll_records(payroll_run_id);

CREATE INDEX idx_payroll_records_employee_created
  ON public.payroll_records(employee_id, created_at DESC);

CREATE INDEX idx_payroll_records_payslip_status
  ON public.payroll_records(payslip_status);

-- Append-only audit logs (never stores face images, video, or biometric embeddings)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role public.app_role,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  summary text,
  old_values jsonb,
  new_values jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_action_not_blank CHECK (char_length(trim(action)) > 0),
  CONSTRAINT audit_logs_entity_type_not_blank CHECK (char_length(trim(entity_type)) > 0)
);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be modified or deleted';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

CREATE INDEX idx_audit_logs_created_at_desc
  ON public.audit_logs(created_at DESC);

CREATE INDEX idx_audit_logs_entity
  ON public.audit_logs(entity_type, entity_id, created_at DESC);

CREATE INDEX idx_audit_logs_actor
  ON public.audit_logs(actor_profile_id, created_at DESC);

-- Generic audit trigger for key HR tables (explicitly NOT attached to employee_check_in_credentials)
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.app_role;
  v_entity_id uuid;
  v_action text;
BEGIN
  v_actor_id := auth.uid();

  IF v_actor_id IS NOT NULL THEN
    SELECT p.role INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = v_actor_id;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_entity_id := NEW.id;
    v_action := TG_TABLE_NAME || '.created';
    INSERT INTO public.audit_logs (
      actor_profile_id, actor_role, action, entity_type, entity_id, new_values
    ) VALUES (
      v_actor_id, v_actor_role, v_action, TG_TABLE_NAME, v_entity_id, to_jsonb(NEW)
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    v_entity_id := NEW.id;
    v_action := TG_TABLE_NAME || '.updated';
    INSERT INTO public.audit_logs (
      actor_profile_id, actor_role, action, entity_type, entity_id, old_values, new_values
    ) VALUES (
      v_actor_id, v_actor_role, v_action, TG_TABLE_NAME, v_entity_id, to_jsonb(OLD), to_jsonb(NEW)
    );
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_audit_profiles
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_hr_manager_permissions
  AFTER INSERT OR UPDATE ON public.hr_manager_permissions
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_employees
  AFTER INSERT OR UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_holidays
  AFTER INSERT OR UPDATE ON public.holidays
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_leave_requests
  AFTER INSERT OR UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_employee_salary_structures
  AFTER INSERT OR UPDATE ON public.employee_salary_structures
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

CREATE TRIGGER trg_audit_payroll_runs
  AFTER INSERT OR UPDATE ON public.payroll_runs
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();
