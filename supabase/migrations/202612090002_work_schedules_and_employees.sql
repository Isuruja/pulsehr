-- Migration 0002: Company settings, work schedules, employees, and check-in credentials
-- PulseHR PostgreSQL / Supabase schema

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'employment_type') THEN
    CREATE TYPE public.employment_type AS ENUM ('Full-time', 'Contract', 'Probation');
  END IF;
END
$$;

-- Organization-level configuration (non-employee reference/policy settings)
CREATE TABLE public.company_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL DEFAULT 'PulseHR Lanka (Pvt) Ltd',
  legal_name text NOT NULL DEFAULT 'PulseHR Workforce Solutions (Private) Limited',
  registration_no text,
  tax_id text,
  industry text,
  timezone text NOT NULL DEFAULT 'Asia/Colombo',
  currency char(3) NOT NULL DEFAULT 'LKR',
  primary_location text NOT NULL DEFAULT 'Colombo HQ',
  address text,
  support_email text,
  support_phone text,
  attendance_policy jsonb NOT NULL DEFAULT '{
    "faceVerificationEnabled": true,
    "requireExplicitConsent": true,
    "pinFallbackAlwaysAvailable": true,
    "graceMinutes": 15,
    "halfDayThresholdHours": 4,
    "autoCheckoutReminder": true,
    "excludeBiometricsFromReports": true
  }'::jsonb,
  holiday_policy jsonb NOT NULL DEFAULT '{
    "countryCalendar": "Sri Lanka",
    "excludePublicHolidaysFromAbsence": true,
    "excludePoyaDaysFromAbsence": true,
    "excludeCompanyHolidaysFromAbsence": true,
    "autoSyncAnnualCalendar": true,
    "defaultScope": "All Staff"
  }'::jsonb,
  payroll_policy jsonb NOT NULL DEFAULT '{
    "payCycle": "Monthly",
    "payDayOfMonth": 28,
    "currency": "LKR",
    "epfEmployeeRate": 8.0,
    "epfEmployerRate": 12.0,
    "etfEmployerRate": 3.0,
    "autoDeductNoPayLeave": true,
    "includeAttendanceAdjustments": true,
    "retainHistoryOnDeactivation": true
  }'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Work schedules (ISO weekday numbers: 1 = Monday .. 7 = Sunday)
CREATE TABLE public.work_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text NOT NULL DEFAULT 'Colombo HQ',
  work_days smallint[] NOT NULL DEFAULT '{1,2,3,4,5}',
  start_time time NOT NULL DEFAULT '09:00:00',
  end_time time NOT NULL DEFAULT '17:30:00',
  break_minutes integer NOT NULL DEFAULT 60,
  grace_minutes integer NOT NULL DEFAULT 15,
  half_day_threshold_hours numeric(4,2) NOT NULL DEFAULT 4.00,
  is_default boolean NOT NULL DEFAULT false,
  status public.record_status NOT NULL DEFAULT 'Active',
  deactivated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT work_schedules_name_unique UNIQUE (name),
  CONSTRAINT work_schedules_work_days_valid CHECK (
    cardinality(work_days) > 0
    AND work_days <@ ARRAY[1,2,3,4,5,6,7]::smallint[]
  ),
  CONSTRAINT work_schedules_time_order CHECK (end_time > start_time),
  CONSTRAINT work_schedules_break_non_negative CHECK (break_minutes >= 0 AND break_minutes <= 240),
  CONSTRAINT work_schedules_grace_non_negative CHECK (grace_minutes >= 0 AND grace_minutes <= 180),
  CONSTRAINT work_schedules_half_day_positive CHECK (half_day_threshold_hours > 0 AND half_day_threshold_hours <= 12),
  CONSTRAINT work_schedules_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_work_schedules_updated_at
  BEFORE UPDATE ON public.work_schedules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE UNIQUE INDEX uq_work_schedules_active_default
  ON public.work_schedules(is_default)
  WHERE is_default = true AND status = 'Active';

CREATE INDEX idx_work_schedules_status_location
  ON public.work_schedules(status, location);

-- Employees directory (deactivate rather than hard-delete to preserve history)
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  employee_code text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  department text NOT NULL,
  job_title text NOT NULL,
  employment_type public.employment_type NOT NULL DEFAULT 'Full-time',
  status public.record_status NOT NULL DEFAULT 'Active',
  start_date date NOT NULL,
  location text NOT NULL DEFAULT 'Colombo HQ',
  manager_id uuid REFERENCES public.employees(id) ON DELETE RESTRICT,
  work_schedule_id uuid REFERENCES public.work_schedules(id) ON DELETE RESTRICT,
  emergency_contact_name text,
  emergency_contact_phone text,
  notes text,
  deactivated_at timestamptz,
  deactivated_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employees_code_unique UNIQUE (employee_code),
  CONSTRAINT employees_email_unique UNIQUE (email),
  CONSTRAINT employees_code_not_blank CHECK (char_length(trim(employee_code)) > 0),
  CONSTRAINT employees_name_not_blank CHECK (char_length(trim(full_name)) > 0),
  CONSTRAINT employees_email_not_blank CHECK (char_length(trim(email)) > 3),
  CONSTRAINT employees_not_own_manager CHECK (manager_id IS NULL OR manager_id <> id),
  CONSTRAINT employees_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_employees_status ON public.employees(status);
CREATE INDEX idx_employees_department_status ON public.employees(department, status);
CREATE INDEX idx_employees_location_status ON public.employees(location, status);
CREATE INDEX idx_employees_manager_id ON public.employees(manager_id);
CREATE INDEX idx_employees_work_schedule_id ON public.employees(work_schedule_id);
CREATE INDEX idx_employees_email_lower ON public.employees(lower(email));

-- Isolated check-in credentials (PIN fallback + minimum consent-gated biometric template)
-- Never exposed in logs, analytics, or reports.
CREATE TABLE public.employee_check_in_credentials (
  employee_id uuid PRIMARY KEY REFERENCES public.employees(id) ON DELETE RESTRICT,
  pin_hash text,
  pin_updated_at timestamptz,
  face_consent_given boolean NOT NULL DEFAULT false,
  face_consent_at timestamptz,
  face_consent_revoked_at timestamptz,
  face_embedding_version text,
  face_template_encrypted text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT check_in_credentials_consent_timestamp CHECK (
    face_consent_given = false OR face_consent_at IS NOT NULL
  ),
  CONSTRAINT check_in_credentials_no_template_without_consent CHECK (
    face_consent_given = true OR face_template_encrypted IS NULL
  )
);

CREATE TRIGGER trg_employee_check_in_credentials_updated_at
  BEFORE UPDATE ON public.employee_check_in_credentials
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
