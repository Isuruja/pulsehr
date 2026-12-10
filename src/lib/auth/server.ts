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
import {
  canManageEmployeeAccount,
  hasCapability,
  type AccountOperation,
  type PermissionCapability,
  type PermissionScope,
} from "./permissions"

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

export class AuthorizationError extends Error {
  readonly status: 401 | 403
  readonly code: "UNAUTHENTICATED" | "ACCOUNT_INACTIVE" | "FORBIDDEN"

  constructor(
    message: string,
    status: 401 | 403,
    code: "UNAUTHENTICATED" | "ACCOUNT_INACTIVE" | "FORBIDDEN"
  ) {
    super(message)
    this.name = "AuthorizationError"
    this.status = status
    this.code = code
  }
}

export interface AuthorizedContext {
  user: AuthenticatedUser
  supabase: SupabaseClient
}

/**
 * Server-side authentication guard for Server Actions and Route Handlers.
 * Throws AuthorizationError instead of redirecting.
 */
export async function requireApiAuth(): Promise<AuthorizedContext> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    throw new AuthorizationError(
      "Authentication required.",
      401,
      "UNAUTHENTICATED"
    )
  }

  const profile = await fetchUserProfileContext(supabase, user.id)
  if (!profile || profile.status !== "Active") {
    throw new AuthorizationError(
      "Account is inactive or missing a valid profile.",
      403,
      "ACCOUNT_INACTIVE"
    )
  }

  return { user: profile, supabase }
}

/**
 * Server-side capability and scope guard for Server Actions and Route Handlers.
 */
export async function requireCapability(
  capability: PermissionCapability,
  scope?: PermissionScope
): Promise<AuthorizedContext> {
  const ctx = await requireApiAuth()

  if (!hasCapability(ctx.user, capability, scope)) {
    throw new AuthorizationError(
      "You do not have permission to perform this action.",
      403,
      "FORBIDDEN"
    )
  }

  return ctx
}

/**
 * Server-side guard restricting sensitive system/account operations to active Admins.
 */
export async function requireAdmin(): Promise<AuthorizedContext> {
  return requireCapability("system:manage")
}

/**
 * Verifies against PostgreSQL that the actor is authorized to manage or deactivate
 * a specific employee record (preventing Admin tampering and out-of-scope edits).
 */
export async function assertEmployeeAccountOperation(
  supabase: SupabaseClient,
  actor: AuthenticatedUser,
  employeeId: string,
  operation: Extract<
    AccountOperation,
    "update_employee" | "deactivate_employee"
  >
): Promise<{
  id: string
  profileId: string | null
  department: string
  location: string
  linkedRole: AppRole | null
}> {
  const { data: emp, error } = await supabase
    .from("employees")
    .select("id, profile_id, department, location")
    .eq("id", employeeId)
    .maybeSingle<{
      id: string
      profile_id: string | null
      department: string
      location: string
    }>()

  if (error || !emp) {
    throw new AuthorizationError(
      "Employee record not found or not accessible.",
      403,
      "FORBIDDEN"
    )
  }

  let linkedRole: AppRole | null = null
  if (emp.profile_id) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", emp.profile_id)
      .maybeSingle<{ role: string }>()

    if (targetProfile && isAppRole(targetProfile.role)) {
      linkedRole = targetProfile.role
    }
  }

  const check = canManageEmployeeAccount(
    actor,
    {
      profileId: emp.profile_id,
      role: linkedRole,
      department: emp.department,
      location: emp.location,
    },
    operation
  )

  if (!check.allowed) {
    throw new AuthorizationError(
      check.reason ?? "You are not authorized to manage this employee.",
      403,
      "FORBIDDEN"
    )
  }

  return {
    id: emp.id,
    profileId: emp.profile_id,
    department: emp.department,
    location: emp.location,
    linkedRole,
  }
}
