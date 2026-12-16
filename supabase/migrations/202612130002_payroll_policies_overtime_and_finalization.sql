-- Migration 202612130002: Configurable payroll policy defaults, optional overtime columns, and finalized payroll protection
-- PulseHR PostgreSQL / Supabase schema

-- 1. Add optional overtime columns and policy snapshot to payroll_runs and payroll_records
ALTER TABLE public.payroll_runs
  ADD COLUMN IF NOT EXISTS total_overtime numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS policy_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payroll_runs_total_overtime_non_negative'
  ) THEN
    ALTER TABLE public.payroll_runs
      ADD CONSTRAINT payroll_runs_total_overtime_non_negative CHECK (total_overtime >= 0);
  END IF;
END
$$;

ALTER TABLE public.payroll_records
  ADD COLUMN IF NOT EXISTS overtime_hours numeric(6,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overtime_amount numeric(12,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payroll_records_overtime_non_negative'
  ) THEN
    ALTER TABLE public.payroll_records
      ADD CONSTRAINT payroll_records_overtime_non_negative CHECK (
        overtime_hours >= 0 AND overtime_amount >= 0
      );
  END IF;
END
$$;

-- 2. Extend default payroll_policy on company_settings with configurable overtime & attendance rules (preserving existing values)
UPDATE public.company_settings
SET payroll_policy = jsonb_build_object(
  'payCycle', COALESCE(payroll_policy->>'payCycle', 'Monthly'),
  'payDayOfMonth', COALESCE((payroll_policy->>'payDayOfMonth')::int, 28),
  'currency', COALESCE(payroll_policy->>'currency', 'LKR'),
  'epfEmployeeRate', COALESCE((payroll_policy->>'epfEmployeeRate')::numeric, 8.0),
  'epfEmployerRate', COALESCE((payroll_policy->>'epfEmployerRate')::numeric, 12.0),
  'etfEmployerRate', COALESCE((payroll_policy->>'etfEmployerRate')::numeric, 3.0),
  'epfIncludeAllowances', COALESCE((payroll_policy->>'epfIncludeAllowances')::boolean, false),
  'autoDeductNoPayLeave', COALESCE((payroll_policy->>'autoDeductNoPayLeave')::boolean, true),
  'includeAttendanceAdjustments', COALESCE((payroll_policy->>'includeAttendanceAdjustments')::boolean, true),
  'unpaidAbsenceDeductionMode', COALESCE(payroll_policy->>'unpaidAbsenceDeductionMode', 'prorated_basic'),
  'lateDeductionEnabled', COALESCE((payroll_policy->>'lateDeductionEnabled')::boolean, false),
  'lateThresholdCount', COALESCE((payroll_policy->>'lateThresholdCount')::int, 3),
  'latePenaltyAmount', COALESCE((payroll_policy->>'latePenaltyAmount')::numeric, 0),
  'overtimeEnabled', COALESCE((payroll_policy->>'overtimeEnabled')::boolean, false),
  'overtimeRateMultiplier', COALESCE((payroll_policy->>'overtimeRateMultiplier')::numeric, 1.5),
  'standardDailyHours', COALESCE((payroll_policy->>'standardDailyHours')::numeric, 8),
  'retainHistoryOnDeactivation', COALESCE((payroll_policy->>'retainHistoryOnDeactivation')::boolean, true)
);

-- 3. Protect finalized payroll runs (Approved / Paid) from silent modification or deletion
CREATE OR REPLACE FUNCTION public.protect_finalized_payroll_runs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('Approved'::public.payroll_run_status, 'Paid'::public.payroll_run_status) THEN
      RAISE EXCEPTION 'Finalized payroll run (%) cannot be deleted', OLD.run_code;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'Paid'::public.payroll_run_status THEN
      RAISE EXCEPTION 'Paid payroll run (%) is immutable and cannot be modified', OLD.run_code;
    END IF;

    IF OLD.status = 'Approved'::public.payroll_run_status THEN
      -- Only allow transitioning Approved -> Paid without altering any financial or period fields
      IF NEW.status IS DISTINCT FROM 'Paid'::public.payroll_run_status THEN
        RAISE EXCEPTION 'Approved payroll run (%) is finalized and cannot be edited or reverted', OLD.run_code;
      END IF;

      IF NEW.run_code IS DISTINCT FROM OLD.run_code
         OR NEW.month_label IS DISTINCT FROM OLD.month_label
         OR NEW.period_start IS DISTINCT FROM OLD.period_start
         OR NEW.period_end IS DISTINCT FROM OLD.period_end
         OR NEW.pay_date IS DISTINCT FROM OLD.pay_date
         OR NEW.working_days IS DISTINCT FROM OLD.working_days
         OR NEW.holiday_count IS DISTINCT FROM OLD.holiday_count
         OR NEW.headcount IS DISTINCT FROM OLD.headcount
         OR NEW.total_basic IS DISTINCT FROM OLD.total_basic
         OR NEW.total_allowances IS DISTINCT FROM OLD.total_allowances
         OR NEW.total_overtime IS DISTINCT FROM OLD.total_overtime
         OR NEW.total_attendance_adjustments IS DISTINCT FROM OLD.total_attendance_adjustments
         OR NEW.total_deductions IS DISTINCT FROM OLD.total_deductions
         OR NEW.total_gross IS DISTINCT FROM OLD.total_gross
         OR NEW.total_net IS DISTINCT FROM OLD.total_net
         OR NEW.policy_snapshot IS DISTINCT FROM OLD.policy_snapshot
         OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
         OR NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
        RAISE EXCEPTION 'Cannot modify finalized payroll run (%) totals or metadata', OLD.run_code;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payroll_runs_protect_finalized ON public.payroll_runs;
CREATE TRIGGER trg_payroll_runs_protect_finalized
  BEFORE UPDATE OR DELETE ON public.payroll_runs
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_finalized_payroll_runs();

-- 4. Protect finalized payroll records (parent run Approved/Paid or payslip Issued) from silent changes
CREATE OR REPLACE FUNCTION public.protect_finalized_payroll_records()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run_status public.payroll_run_status;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT pr.status INTO v_run_status
    FROM public.payroll_runs pr
    WHERE pr.id = NEW.payroll_run_id;

    IF v_run_status IN ('Approved'::public.payroll_run_status, 'Paid'::public.payroll_run_status) THEN
      RAISE EXCEPTION 'Cannot insert payroll records into a finalized payroll run';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    SELECT pr.status INTO v_run_status
    FROM public.payroll_runs pr
    WHERE pr.id = OLD.payroll_run_id;

    IF v_run_status IN ('Approved'::public.payroll_run_status, 'Paid'::public.payroll_run_status)
       OR OLD.payslip_status = 'Issued'::public.payslip_status THEN
      RAISE EXCEPTION 'Finalized or issued payroll record cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT pr.status INTO v_run_status
    FROM public.payroll_runs pr
    WHERE pr.id = OLD.payroll_run_id;

    IF OLD.payslip_status = 'Issued'::public.payslip_status THEN
      RAISE EXCEPTION 'Issued payslip record cannot be modified';
    END IF;

    IF v_run_status IN ('Approved'::public.payroll_run_status, 'Paid'::public.payroll_run_status) THEN
      -- Only allow issuing an unissued payslip on an Approved/Paid run without changing any amounts or snapshots
      IF NEW.payslip_status IS DISTINCT FROM 'Issued'::public.payslip_status THEN
        RAISE EXCEPTION 'Payroll record belongs to a finalized run and cannot be modified';
      END IF;

      IF NEW.payroll_run_id IS DISTINCT FROM OLD.payroll_run_id
         OR NEW.employee_id IS DISTINCT FROM OLD.employee_id
         OR NEW.salary_structure_id IS DISTINCT FROM OLD.salary_structure_id
         OR NEW.employee_code_snapshot IS DISTINCT FROM OLD.employee_code_snapshot
         OR NEW.full_name_snapshot IS DISTINCT FROM OLD.full_name_snapshot
         OR NEW.department_snapshot IS DISTINCT FROM OLD.department_snapshot
         OR NEW.job_title_snapshot IS DISTINCT FROM OLD.job_title_snapshot
         OR NEW.employee_status_snapshot IS DISTINCT FROM OLD.employee_status_snapshot
         OR NEW.bank_name IS DISTINCT FROM OLD.bank_name
         OR NEW.bank_account_masked IS DISTINCT FROM OLD.bank_account_masked
         OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
         OR NEW.basic_salary IS DISTINCT FROM OLD.basic_salary
         OR NEW.allowances IS DISTINCT FROM OLD.allowances
         OR NEW.allowances_total IS DISTINCT FROM OLD.allowances_total
         OR NEW.present_days IS DISTINCT FROM OLD.present_days
         OR NEW.paid_leave_days IS DISTINCT FROM OLD.paid_leave_days
         OR NEW.holiday_days_excluded IS DISTINCT FROM OLD.holiday_days_excluded
         OR NEW.unpaid_absence_days IS DISTINCT FROM OLD.unpaid_absence_days
         OR NEW.late_arrivals IS DISTINCT FROM OLD.late_arrivals
         OR NEW.overtime_hours IS DISTINCT FROM OLD.overtime_hours
         OR NEW.overtime_amount IS DISTINCT FROM OLD.overtime_amount
         OR NEW.attendance_adjustment_amount IS DISTINCT FROM OLD.attendance_adjustment_amount
         OR NEW.attendance_adjustment_note IS DISTINCT FROM OLD.attendance_adjustment_note
         OR NEW.deductions IS DISTINCT FROM OLD.deductions
         OR NEW.deductions_total IS DISTINCT FROM OLD.deductions_total
         OR NEW.epf_employee_amount IS DISTINCT FROM OLD.epf_employee_amount
         OR NEW.epf_employer_amount IS DISTINCT FROM OLD.epf_employer_amount
         OR NEW.etf_employer_amount IS DISTINCT FROM OLD.etf_employer_amount
         OR NEW.gross_salary IS DISTINCT FROM OLD.gross_salary
         OR NEW.net_salary IS DISTINCT FROM OLD.net_salary THEN
        RAISE EXCEPTION 'Cannot alter finalized payroll record figures or snapshots';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payroll_records_protect_finalized ON public.payroll_records;
CREATE TRIGGER trg_payroll_records_protect_finalized
  BEFORE INSERT OR UPDATE OR DELETE ON public.payroll_records
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_finalized_payroll_records();

-- 5. Attach immutable audit logging to payroll_records as well
DROP TRIGGER IF EXISTS trg_audit_payroll_records ON public.payroll_records;
CREATE TRIGGER trg_audit_payroll_records
  AFTER INSERT OR UPDATE ON public.payroll_records
  FOR EACH ROW
  EXECUTE FUNCTION public.write_audit_log();
