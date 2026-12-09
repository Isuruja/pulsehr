-- Migration 0003: Sri Lankan holidays, schedule-aware working-day helpers, and attendance records
-- PulseHR PostgreSQL / Supabase schema

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'holiday_category') THEN
    CREATE TYPE public.holiday_category AS ENUM (
      'Public Holiday',
      'Poya Day',
      'Festival',
      'Company Holiday'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'attendance_status') THEN
    CREATE TYPE public.attendance_status AS ENUM (
      'Present',
      'Late',
      'On Leave',
      'Absent'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_method') THEN
    CREATE TYPE public.verification_method AS ENUM (
      'Face',
      'PIN',
      'System'
    );
  END IF;
END
$$;

-- Sri Lankan statutory, Poya, festival, and company holidays
CREATE TABLE public.holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  holiday_date date NOT NULL,
  category public.holiday_category NOT NULL,
  scope text NOT NULL DEFAULT 'All Staff',
  exclude_from_absence boolean NOT NULL DEFAULT true,
  status public.record_status NOT NULL DEFAULT 'Active',
  description text,
  deactivated_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT holidays_name_not_blank CHECK (char_length(trim(name)) > 0),
  CONSTRAINT holidays_scope_not_blank CHECK (char_length(trim(scope)) > 0),
  CONSTRAINT holidays_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_holidays_updated_at
  BEFORE UPDATE ON public.holidays
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX uq_holidays_active_date_scope_name
  ON public.holidays(holiday_date, scope, lower(name))
  WHERE status = 'Active';

CREATE INDEX idx_holidays_date_status_exclude
  ON public.holidays(holiday_date, status, exclude_from_absence);

CREATE INDEX idx_holidays_category_date
  ON public.holidays(category, holiday_date);

-- Check whether a given date is an active absence-excluding holiday for a location
CREATE OR REPLACE FUNCTION public.is_applicable_holiday(
  p_date date,
  p_location text DEFAULT 'All Staff'
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.holidays h
    WHERE h.holiday_date = p_date
      AND h.status = 'Active'
      AND h.exclude_from_absence = true
      AND (h.scope = 'All Staff' OR h.scope = p_location)
  );
$$;

-- Count scheduled working days for an employee between two dates (inclusive),
-- respecting both the employee's work schedule and Sri Lankan holidays.
CREATE OR REPLACE FUNCTION public.count_working_days(
  p_employee_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS integer
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_work_days smallint[];
  v_location text;
  v_count integer;
BEGIN
  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN
    RETURN 0;
  END IF;

  SELECT
    COALESCE(ws.work_days, def_ws.work_days, ARRAY[1,2,3,4,5]::smallint[]),
    COALESCE(e.location, 'All Staff')
  INTO v_work_days, v_location
  FROM public.employees e
  LEFT JOIN public.work_schedules ws
    ON ws.id = e.work_schedule_id AND ws.status = 'Active'
  LEFT JOIN public.work_schedules def_ws
    ON def_ws.is_default = true AND def_ws.status = 'Active'
  WHERE e.id = p_employee_id;

  IF NOT FOUND THEN
    v_work_days := ARRAY[1,2,3,4,5]::smallint[];
    v_location := 'All Staff';
  END IF;

  SELECT COUNT(*)::integer
  INTO v_count
  FROM generate_series(p_start_date, p_end_date, interval '1 day') AS gs(d)
  WHERE EXTRACT(ISODOW FROM gs.d)::smallint = ANY(v_work_days)
    AND NOT public.is_applicable_holiday(gs.d::date, v_location);

  RETURN COALESCE(v_count, 0);
END;
$$;

-- Daily attendance records (history preserved across deactivation and edits)
-- Never stores face images, video, or biometric embeddings.
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  work_schedule_id uuid REFERENCES public.work_schedules(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  check_in_at timestamptz,
  check_out_at timestamptz,
  work_minutes integer,
  verification_method public.verification_method NOT NULL DEFAULT 'PIN',
  status public.attendance_status NOT NULL DEFAULT 'Present',
  location text NOT NULL DEFAULT 'Colombo HQ',
  is_holiday_excluded boolean NOT NULL DEFAULT false,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_employee_date_unique UNIQUE (employee_id, attendance_date),
  CONSTRAINT attendance_checkout_requires_checkin CHECK (
    check_out_at IS NULL OR check_in_at IS NOT NULL
  ),
  CONSTRAINT attendance_checkout_after_checkin CHECK (
    check_out_at IS NULL OR check_out_at >= check_in_at
  ),
  CONSTRAINT attendance_work_minutes_non_negative CHECK (
    work_minutes IS NULL OR work_minutes >= 0
  )
);

CREATE OR REPLACE FUNCTION public.compute_attendance_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_location text;
  v_schedule_id uuid;
BEGIN
  IF NEW.check_in_at IS NOT NULL AND NEW.check_out_at IS NOT NULL THEN
    NEW.work_minutes := FLOOR(EXTRACT(EPOCH FROM (NEW.check_out_at - NEW.check_in_at)) / 60)::integer;
  ELSE
    NEW.work_minutes := NULL;
  END IF;

  IF NEW.work_schedule_id IS NULL THEN
    SELECT e.work_schedule_id, e.location
    INTO v_schedule_id, v_location
    FROM public.employees e
    WHERE e.id = NEW.employee_id;

    NEW.work_schedule_id := v_schedule_id;
    IF NEW.location IS NULL OR char_length(trim(NEW.location)) = 0 THEN
      NEW.location := COALESCE(v_location, 'Colombo HQ');
    END IF;
  END IF;

  NEW.is_holiday_excluded := public.is_applicable_holiday(NEW.attendance_date, NEW.location);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_attendance_compute_fields
  BEFORE INSERT OR UPDATE ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_attendance_fields();

CREATE TRIGGER trg_attendance_records_updated_at
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_attendance_date_status
  ON public.attendance_records(attendance_date DESC, status);

CREATE INDEX idx_attendance_employee_date
  ON public.attendance_records(employee_id, attendance_date DESC);

CREATE INDEX idx_attendance_location_date
  ON public.attendance_records(location, attendance_date DESC);
