-- Migration 0004: Leave policies, balances, and leave requests (Sri Lankan holiday-aware)
-- PulseHR PostgreSQL / Supabase schema

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'leave_type') THEN
    CREATE TYPE public.leave_type AS ENUM (
      'Annual Leave',
      'Casual Leave',
      'Medical Leave',
      'No-Pay Leave'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'leave_status') THEN
    CREATE TYPE public.leave_status AS ENUM (
      'Pending',
      'Approved',
      'Rejected',
      'Cancelled'
    );
  END IF;
END
$$;

-- Configurable leave type rules (deactivate rather than delete)
CREATE TABLE public.leave_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_type public.leave_type NOT NULL,
  default_annual_allowance numeric(5,2),
  is_paid boolean NOT NULL DEFAULT true,
  requires_approval boolean NOT NULL DEFAULT true,
  status public.record_status NOT NULL DEFAULT 'Active',
  deactivated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_policies_allowance_non_negative CHECK (
    default_annual_allowance IS NULL OR default_annual_allowance >= 0
  ),
  CONSTRAINT leave_policies_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_leave_policies_updated_at
  BEFORE UPDATE ON public.leave_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX uq_leave_policies_active_type
  ON public.leave_policies(leave_type)
  WHERE status = 'Active';

-- Per-employee annual leave balances
CREATE TABLE public.leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  leave_year integer NOT NULL,
  leave_type public.leave_type NOT NULL,
  allocated_days numeric(5,2) NOT NULL DEFAULT 0,
  used_days numeric(5,2) NOT NULL DEFAULT 0,
  pending_days numeric(5,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_balances_unique UNIQUE (employee_id, leave_year, leave_type),
  CONSTRAINT leave_balances_year_valid CHECK (leave_year >= 2020 AND leave_year <= 2100),
  CONSTRAINT leave_balances_non_negative CHECK (
    allocated_days >= 0 AND used_days >= 0 AND pending_days >= 0
  )
);

CREATE TRIGGER trg_leave_balances_updated_at
  BEFORE UPDATE ON public.leave_balances
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_leave_balances_employee_year
  ON public.leave_balances(employee_id, leave_year);

-- Employee leave requests
CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  leave_type public.leave_type NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  days_count numeric(5,2) NOT NULL DEFAULT 0,
  excluded_holiday_names text[] NOT NULL DEFAULT '{}',
  reason text NOT NULL,
  status public.leave_status NOT NULL DEFAULT 'Pending',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  review_note text,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_requests_date_order CHECK (end_date >= start_date),
  CONSTRAINT leave_requests_days_non_negative CHECK (days_count >= 0),
  CONSTRAINT leave_requests_reason_not_blank CHECK (char_length(trim(reason)) > 0),
  CONSTRAINT leave_requests_review_consistency CHECK (
    status NOT IN ('Approved', 'Rejected') OR reviewed_at IS NOT NULL
  )
);

-- Automatically calculate schedule-aware working days and excluded Sri Lankan holidays
CREATE OR REPLACE FUNCTION public.compute_leave_request_days()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_location text;
  v_work_days smallint[];
  v_holidays text[];
BEGIN
  SELECT
    COALESCE(e.location, 'All Staff'),
    COALESCE(ws.work_days, def_ws.work_days, ARRAY[1,2,3,4,5]::smallint[])
  INTO v_location, v_work_days
  FROM public.employees e
  LEFT JOIN public.work_schedules ws
    ON ws.id = e.work_schedule_id AND ws.status = 'Active'
  LEFT JOIN public.work_schedules def_ws
    ON def_ws.is_default = true AND def_ws.status = 'Active'
  WHERE e.id = NEW.employee_id;

  NEW.days_count := public.count_working_days(NEW.employee_id, NEW.start_date, NEW.end_date);

  SELECT COALESCE(array_agg(h.name ORDER BY h.holiday_date), '{}'::text[])
  INTO v_holidays
  FROM public.holidays h
  WHERE h.holiday_date BETWEEN NEW.start_date AND NEW.end_date
    AND h.status = 'Active'
    AND h.exclude_from_absence = true
    AND (h.scope = 'All Staff' OR h.scope = v_location)
    AND EXTRACT(ISODOW FROM h.holiday_date)::smallint = ANY(COALESCE(v_work_days, ARRAY[1,2,3,4,5]::smallint[]));

  NEW.excluded_holiday_names := v_holidays;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_leave_requests_compute_days
  BEFORE INSERT OR UPDATE OF employee_id, start_date, end_date ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_leave_request_days();

CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_leave_requests_employee_status_date
  ON public.leave_requests(employee_id, status, start_date DESC);

CREATE INDEX idx_leave_requests_status_submitted
  ON public.leave_requests(status, submitted_at DESC);

CREATE INDEX idx_leave_requests_date_range
  ON public.leave_requests(start_date, end_date);
