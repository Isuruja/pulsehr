-- Migration 0001: Extensions, core enums, profiles, user roles, and HR manager permissions
-- PulseHR PostgreSQL / Supabase schema

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Core enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('Admin', 'HR Manager', 'Employee');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'record_status') THEN
    CREATE TYPE public.record_status AS ENUM ('Active', 'Inactive');
  END IF;
END
$$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- User profiles linked 1:1 to Supabase Auth users
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  email text NOT NULL,
  full_name text NOT NULL,
  avatar_url text,
  role public.app_role NOT NULL DEFAULT 'Employee',
  status public.record_status NOT NULL DEFAULT 'Active',
  deactivated_at timestamptz,
  deactivated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  notification_preferences jsonb NOT NULL DEFAULT '{
    "attendanceReminders": true,
    "leaveApprovalAlerts": true,
    "holidayCalendarUpdates": true,
    "payslipIssuedAlerts": true,
    "weeklyDigestEmail": false,
    "inAppAlerts": true
  }'::jsonb,
  last_active_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_email_unique UNIQUE (email),
  CONSTRAINT profiles_email_not_blank CHECK (char_length(trim(email)) > 3),
  CONSTRAINT profiles_full_name_not_blank CHECK (char_length(trim(full_name)) > 0),
  CONSTRAINT profiles_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Scoped permissions for HR Managers (Admin has full access; Employee has self-service only)
CREATE TABLE public.hr_manager_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_departments text[] NOT NULL DEFAULT '{}',
  assigned_locations text[] NOT NULL DEFAULT '{}',
  can_manage_employees boolean NOT NULL DEFAULT true,
  can_manage_attendance boolean NOT NULL DEFAULT true,
  can_approve_leave boolean NOT NULL DEFAULT true,
  can_manage_holidays boolean NOT NULL DEFAULT true,
  can_manage_payroll boolean NOT NULL DEFAULT false,
  can_view_reports boolean NOT NULL DEFAULT true,
  status public.record_status NOT NULL DEFAULT 'Active',
  deactivated_at timestamptz,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_manager_permissions_deactivation_consistency CHECK (
    (status = 'Active' AND deactivated_at IS NULL)
    OR (status = 'Inactive' AND deactivated_at IS NOT NULL)
  )
);

CREATE TRIGGER trg_hr_manager_permissions_updated_at
  BEFORE UPDATE ON public.hr_manager_permissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Immutable role assignment history
CREATE TABLE public.user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_role public.app_role,
  new_role public.app_role NOT NULL,
  changed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Automatically provision a profile row when a Supabase Auth user is created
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
    WHEN (NEW.raw_user_meta_data ->> 'role') IN ('Admin', 'HR Manager', 'Employee')
      THEN (NEW.raw_user_meta_data ->> 'role')::public.app_role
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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Indexes
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_status ON public.profiles(status);
CREATE INDEX idx_profiles_email_lower ON public.profiles(lower(email));

CREATE UNIQUE INDEX uq_hr_manager_permissions_active_profile
  ON public.hr_manager_permissions(profile_id)
  WHERE status = 'Active';

CREATE INDEX idx_hr_manager_permissions_departments
  ON public.hr_manager_permissions USING gin(assigned_departments);

CREATE INDEX idx_hr_manager_permissions_locations
  ON public.hr_manager_permissions USING gin(assigned_locations);

CREATE INDEX idx_user_role_assignments_profile_created
  ON public.user_role_assignments(profile_id, created_at DESC);
