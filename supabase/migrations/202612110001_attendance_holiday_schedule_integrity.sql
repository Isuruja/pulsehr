-- Migration 202612110001: Attendance integrity, holiday/leave absence exclusion, and default Sri Lankan schedules/holidays
-- PulseHR PostgreSQL / Supabase schema

-- 1. Fix prevent_attendance_tampering() to reference actual attendance_records columns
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
      -- Employee self-service check-out only: cannot alter check-in, status, schedule, location, or verification method
      IF NEW.employee_id IS DISTINCT FROM OLD.employee_id
         OR NEW.attendance_date IS DISTINCT FROM OLD.attendance_date
         OR NEW.check_in_at IS DISTINCT FROM OLD.check_in_at
         OR NEW.verification_method IS DISTINCT FROM OLD.verification_method
         OR NEW.status IS DISTINCT FROM OLD.status
         OR NEW.work_schedule_id IS DISTINCT FROM OLD.work_schedule_id
         OR NEW.location IS DISTINCT FROM OLD.location
         OR NEW.is_holiday_excluded IS DISTINCT FROM OLD.is_holiday_excluded THEN
        RAISE EXCEPTION 'Employees may only record check-out time on their own attendance';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Enforce at the database level that approved leave and applicable holidays cannot be recorded as Absent
CREATE OR REPLACE FUNCTION public.prevent_false_absence_on_leave_or_holiday()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_location text;
BEGIN
  IF NEW.status = 'Absent'::public.attendance_status THEN
    v_location := COALESCE(
      NULLIF(trim(NEW.location), ''),
      (SELECT e.location FROM public.employees e WHERE e.id = NEW.employee_id),
      'All Staff'
    );

    IF public.is_applicable_holiday(NEW.attendance_date, v_location) THEN
      RAISE EXCEPTION 'Cannot mark employee Absent on an applicable absence-excluding holiday';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.leave_requests lr
      WHERE lr.employee_id = NEW.employee_id
        AND lr.status = 'Approved'::public.leave_status
        AND NEW.attendance_date BETWEEN lr.start_date AND lr.end_date
    ) THEN
      RAISE EXCEPTION 'Cannot mark employee Absent during an approved leave period';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_prevent_false_absence ON public.attendance_records;
CREATE TRIGGER trg_attendance_prevent_false_absence
  BEFORE INSERT OR UPDATE ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_false_absence_on_leave_or_holiday();

-- 3. Seed default Sri Lankan work schedules (idempotent)
INSERT INTO public.work_schedules (
  name,
  location,
  work_days,
  start_time,
  end_time,
  break_minutes,
  grace_minutes,
  half_day_threshold_hours,
  is_default,
  status
)
VALUES
  (
    'Colombo HQ Standard Shift',
    'Colombo HQ',
    '{1,2,3,4,5}',
    '08:45:00',
    '17:30:00',
    45,
    15,
    4.00,
    true,
    'Active'
  ),
  (
    'Kandy Support Operations',
    'Kandy Branch',
    '{1,2,3,4,5}',
    '09:00:00',
    '18:00:00',
    60,
    15,
    4.00,
    false,
    'Active'
  )
ON CONFLICT (name) DO NOTHING;

-- 4. Seed 2026 Sri Lankan statutory & Poya holidays (idempotent)
INSERT INTO public.holidays (name, holiday_date, category, scope, exclude_from_absence, status, description)
SELECT v.name, v.holiday_date, v.category::public.holiday_category, v.scope, v.exclude_from_absence, 'Active'::public.record_status, v.description
FROM (
  VALUES
    ('Duruthu Full Moon Poya Day', DATE '2026-01-03', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Tamil Thai Pongal Day', DATE '2026-01-14', 'Festival', 'All Staff', true, 'Harvest festival observed across Sri Lanka.'),
    ('Navam Full Moon Poya Day', DATE '2026-02-01', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('National Independence Day', DATE '2026-02-04', 'Public Holiday', 'All Staff', true, '78th Independence Day of Sri Lanka.'),
    ('Medin Full Moon Poya Day', DATE '2026-03-02', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Eid al-Fitr (Ramazan Festival)', DATE '2026-03-20', 'Festival', 'All Staff', true, 'Islamic festival marking the end of Ramadan.'),
    ('Bak Full Moon Poya Day', DATE '2026-04-01', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Good Friday', DATE '2026-04-03', 'Public Holiday', 'All Staff', true, 'Christian statutory public holiday.'),
    ('Day Prior to Sinhala & Tamil New Year', DATE '2026-04-13', 'Festival', 'All Staff', true, 'New Year Eve statutory holiday.'),
    ('Sinhala & Tamil New Year Day', DATE '2026-04-14', 'Festival', 'All Staff', true, 'Aluth Avurudda national festival holiday.'),
    ('May Day (International Workers'' Day)', DATE '2026-05-01', 'Public Holiday', 'All Staff', true, 'Statutory Labour Day public holiday.'),
    ('Vesak Full Moon Poya Day', DATE '2026-05-01', 'Poya Day', 'All Staff', true, 'Vesak Poya statutory holiday.'),
    ('Day Following Vesak Full Moon Poya', DATE '2026-05-02', 'Public Holiday', 'All Staff', true, 'Second day of Vesak national observance.'),
    ('Poson Full Moon Poya Day', DATE '2026-06-29', 'Poya Day', 'All Staff', true, 'Commemorating the introduction of Buddhism to Sri Lanka.'),
    ('Esala Full Moon Poya Day', DATE '2026-07-29', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Milad-Un-Nabi (Prophet''s Birthday)', DATE '2026-08-26', 'Festival', 'All Staff', true, 'Islamic statutory holiday.'),
    ('Nikini Full Moon Poya Day', DATE '2026-08-27', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Binara Full Moon Poya Day', DATE '2026-09-26', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Vap Full Moon Poya Day', DATE '2026-10-25', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Deepavali Festival Day', DATE '2026-11-08', 'Festival', 'All Staff', true, 'Hindu Festival of Lights.'),
    ('Il Full Moon Poya Day', DATE '2026-11-24', 'Poya Day', 'All Staff', true, 'Monthly full moon Poya statutory holiday.'),
    ('Unduvap Full Moon Poya Day', DATE '2026-12-23', 'Poya Day', 'All Staff', true, 'Sanghamitta Day & Unduvap Poya.'),
    ('Christmas Day', DATE '2026-12-25', 'Public Holiday', 'All Staff', true, 'Statutory Christmas public holiday.')
) AS v(name, holiday_date, category, scope, exclude_from_absence, description)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.holidays h
  WHERE h.holiday_date = v.holiday_date
    AND h.scope = v.scope
    AND lower(h.name) = lower(v.name)
    AND h.status = 'Active'
);
