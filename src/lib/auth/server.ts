import { cache } from "react"
import { redirect } from "next/navigation"
import type { SupabaseClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import {
  canAccessRoute,
  getDefaultRouteForRole,
  isAppRole,
  type AppRole,
  type AuthenticatedUser,
  type HrManagerPermissions,
} from "./roles"

interface ProfileRow {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  role: string
  status: string
}

interface HrPermissionsRow {
  assigned_departments: string[] | null
  assigned_locations: string[] | null
  can_manage_employees: boolean
  can_manage_attendance: boolean
  can_approve_leave: boolean
  can_manage_holidays: boolean
  can_manage_payroll: boolean
  can_view_reports: boolean
}

export async function fetchUserProfileContext(
  supabase: SupabaseClient,
  userId: string
): Promise<AuthenticatedUser | null> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, full_name, avatar_url, role, status")
    .eq("id", userId)
    .maybeSingle<ProfileRow>()

  if (profileError || !profile) {
    return null
  }

  if (!isAppRole(profile.role)) {
    return null
  }

  const status = profile.status === "Active" ? "Active" : "Inactive"
  let hrPermissions: HrManagerPermissions | null = null

  if (profile.role === "HR Manager" && status === "Active") {
    const { data: permRow } = await supabase
      .from("hr_manager_permissions")
      .select(
        "assigned_departments, assigned_locations, can_manage_employees, can_manage_attendance, can_approve_leave, can_manage_holidays, can_manage_payroll, can_view_reports"
      )
      .eq("profile_id", profile.id)
      .eq("status", "Active")
      .maybeSingle<HrPermissionsRow>()

    if (permRow) {
      hrPermissions = {
        assignedDepartments: permRow.assigned_departments ?? [],
        assignedLocations: permRow.assigned_locations ?? [],
        canManageEmployees: permRow.can_manage_employees,
        canManageAttendance: permRow.can_manage_attendance,
        canApproveLeave: permRow.can_approve_leave,
        canManageHolidays: permRow.can_manage_holidays,
        canManagePayroll: permRow.can_manage_payroll,
        canViewReports: permRow.can_view_reports,
      }
    }
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
    role: profile.role,
    status,
    hrPermissions,
  }
}

/**
 * Resolves and verifies the current authenticated user and their database profile
 * on the server using `supabase.auth.getUser()` (never trusting client claims).
 */
export const getCurrentUserContext = cache(
  async (): Promise<AuthenticatedUser | null> => {
    const supabase = await createClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()

    if (error || !user) {
      return null
    }

    const profile = await fetchUserProfileContext(supabase, user.id)
    if (!profile || profile.status !== "Active") {
      return null
    }

    return profile
  }
)

/**
 * Server-side guard for protected Server Components and layouts.
 * Redirects unauthenticated or inactive users to `/login`.
 */
export async function requireAuth(): Promise<AuthenticatedUser> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    redirect("/login")
  }

  const profile = await fetchUserProfileContext(supabase, user.id)
  if (!profile) {
    redirect("/login?error=profile_missing")
  }

  if (profile.status !== "Active") {
    await supabase.auth.signOut()
    redirect("/login?error=account_inactive")
  }

  return profile
}

/**
 * Server-side role and route guard. Verifies both authentication and role/permission
 * authorization against PostgreSQL on the server.
 */
export async function requireRoleAccess(
  allowedRoles: readonly AppRole[],
  pathname?: string
): Promise<AuthenticatedUser> {
  const user = await requireAuth()

  if (!allowedRoles.includes(user.role)) {
    redirect(getDefaultRouteForRole(user.role))
  }

  if (pathname && !canAccessRoute(user, pathname)) {
    redirect(getDefaultRouteForRole(user.role))
  }

  return user
}
