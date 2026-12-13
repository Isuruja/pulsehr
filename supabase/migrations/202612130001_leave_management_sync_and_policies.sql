-- Migration 202612130001: Leave policies seed, overlap guard, idempotent balance sync, and attendance sync on approval
-- PulseHR PostgreSQL / Supabase schema

-- 1. Seed default Sri Lankan leave policies (idempotent)
INSERT INTO public.leave_policies (
  leave_type,
  default_annual_allowance,
  is_paid,
  requires_approval,
  status
)
VALUES
  ('Annual Leave'::public.leave_type, 14.00, true, true, 'Active'::public.record_status),
  ('Casual Leave'::public.leave_type, 7.00, true, true, 'Active'::public.record_status),
  ('Medical Leave'::public.leave_type, 7.00, true, true, 'Active'::public.record_status),
  ('No-Pay Leave'::public.leave_type, NULL, false, true, 'Active'::public.record_status)
ON CONFLICT DO NOTHING;

-- 2. Prevent overlapping Pending or Approved leave requests for the same employee
CREATE OR REPLACE FUNCTION public.prevent_overlapping_leave_requests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('Pending'::public.leave_status, 'Approved'::public.leave_status) THEN
    IF EXISTS (
      SELECT 1
      FROM public.leave_requests lr
      WHERE lr.employee_id = NEW.employee_id
        AND lr.id IS DISTINCT FROM NEW.id
        AND lr.status IN ('Pending'::public.leave_status, 'Approved'::public.leave_status)
        AND daterange(lr.start_date, lr.end_date, '[]') && daterange(NEW.start_date, NEW.end_date, '[]')
    ) THEN
      RAISE EXCEPTION 'Leave request overlaps with an existing pending or approved leave request';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leave_requests_prevent_overlap ON public.leave_requests;
CREATE TRIGGER trg_leave_requests_prevent_overlap
  BEFORE INSERT OR UPDATE OF employee_id, start_date, end_date, status ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_overlapping_leave_requests();

-- 3. Idempotently synchronize leave_balances from leave_requests
CREATE OR REPLACE FUNCTION public.recompute_leave_balance(
  p_employee_id uuid,
  p_leave_year integer,
  p_leave_type public.leave_type
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used numeric(5,2);
  v_pending numeric(5,2);
  v_default_allowance numeric(5,2);
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN status = 'Approved'::public.leave_status THEN days_count ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN status = 'Pending'::public.leave_status THEN days_count ELSE 0 END), 0)
  INTO v_used, v_pending
  FROM public.leave_requests
  WHERE employee_id = p_employee_id
    AND leave_type = p_leave_type
    AND EXTRACT(YEAR FROM start_date)::integer = p_leave_year;

  SELECT COALESCE(lp.default_annual_allowance, 0)
  INTO v_default_allowance
  FROM public.leave_policies lp
  WHERE lp.leave_type = p_leave_type
    AND lp.status = 'Active'::public.record_status
  LIMIT 1;

  v_default_allowance := COALESCE(
    v_default_allowance,
    CASE p_leave_type
      WHEN 'Annual Leave'::public.leave_type THEN 14.00
      WHEN 'Casual Leave'::public.leave_type THEN 7.00
      WHEN 'Medical Leave'::public.leave_type THEN 7.00
      ELSE 0.00
    END
  );

  INSERT INTO public.leave_balances (
    employee_id,
    leave_year,
    leave_type,
    allocated_days,
    used_days,
    pending_days
  )
  VALUES (
    p_employee_id,
    p_leave_year,
    p_leave_type,
    v_default_allowance,
    v_used,
    v_pending
  )
  ON CONFLICT (employee_id, leave_year, leave_type)
  DO UPDATE SET
    used_days = EXCLUDED.used_days,
    pending_days = EXCLUDED.pending_days;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_leave_balance_on_request_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.recompute_leave_balance(
      NEW.employee_id,
      EXTRACT(YEAR FROM NEW.start_date)::integer,
      NEW.leave_type
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.employee_id IS DISTINCT FROM NEW.employee_id
       OR EXTRACT(YEAR FROM OLD.start_date)::integer IS DISTINCT FROM EXTRACT(YEAR FROM NEW.start_date)::integer
       OR OLD.leave_type IS DISTINCT FROM NEW.leave_type THEN
      PERFORM public.recompute_leave_balance(
        OLD.employee_id,
        EXTRACT(YEAR FROM OLD.start_date)::integer,
        OLD.leave_type
      );
    END IF;

    PERFORM public.recompute_leave_balance(
      NEW.employee_id,
      EXTRACT(YEAR FROM NEW.start_date)::integer,
      NEW.leave_type
    );
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_leave_requests_sync_balance ON public.leave_requests;
CREATE TRIGGER trg_leave_requests_sync_balance
  AFTER INSERT OR UPDATE OF employee_id, leave_type, start_date, end_date, days_count, status ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_leave_balance_on_request_change();

-- 4. Update attendance_records when a leave request is approved
CREATE OR REPLACE FUNCTION public.sync_attendance_on_leave_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Colombo')::date;
  v_location text;
  v_schedule_id uuid;
  v_work_days smallint[];
  v_day date;
BEGIN
  IF NEW.status = 'Approved'::public.leave_status
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'Approved'::public.leave_status) THEN
    SELECT
      COALESCE(e.location, 'Colombo HQ'),
      COALESCE(ws.id, def_ws.id),
      COALESCE(ws.work_days, def_ws.work_days, ARRAY[1,2,3,4,5]::smallint[])
    INTO v_location, v_schedule_id, v_work_days
    FROM public.employees e
    LEFT JOIN public.work_schedules ws
      ON ws.id = e.work_schedule_id AND ws.status = 'Active'::public.record_status
    LEFT JOIN public.work_schedules def_ws
      ON def_ws.is_default = true AND def_ws.status = 'Active'::public.record_status
    WHERE e.id = NEW.employee_id;

    -- Convert any previously recorded Absent rows in the approved leave range to On Leave
    UPDATE public.attendance_records
    SET
      status = 'On Leave'::public.attendance_status,
      notes = COALESCE(NULLIF(trim(notes), ''), NEW.leave_type::text),
      recorded_by = COALESCE(NEW.reviewed_by, recorded_by)
    WHERE employee_id = NEW.employee_id
      AND attendance_date BETWEEN NEW.start_date AND NEW.end_date
      AND status = 'Absent'::public.attendance_status;

    -- Record On Leave rows for past/today scheduled working days without an attendance entry
    IF NEW.start_date <= v_today THEN
      FOR v_day IN
        SELECT gs.d::date
        FROM generate_series(NEW.start_date, LEAST(NEW.end_date, v_today), interval '1 day') AS gs(d)
        WHERE EXTRACT(ISODOW FROM gs.d)::smallint = ANY(COALESCE(v_work_days, ARRAY[1,2,3,4,5]::smallint[]))
          AND NOT public.is_applicable_holiday(gs.d::date, v_location)
      LOOP
        INSERT INTO public.attendance_records (
          employee_id,
          work_schedule_id,
          attendance_date,
          verification_method,
          status,
          location,
          is_holiday_excluded,
          notes,
          recorded_by
        )
        VALUES (
          NEW.employee_id,
          v_schedule_id,
          v_day,
          'System'::public.verification_method,
          'On Leave'::public.attendance_status,
          v_location,
          false,
          NEW.leave_type::text,
          NEW.reviewed_by
        )
        ON CONFLICT (employee_id, attendance_date) DO NOTHING;
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leave_requests_sync_attendance ON public.leave_requests;
CREATE TRIGGER trg_leave_requests_sync_attendance
  AFTER INSERT OR UPDATE OF status ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_attendance_on_leave_approval();
