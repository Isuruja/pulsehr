export type AppRole = "Admin" | "HR Manager" | "Employee"

export type HrCapability =
  | "employees"
  | "attendance"
  | "leave"
  | "holidays"
  | "payroll"
  | "reports"

export interface HrManagerPermissions {
  assignedDepartments: string[]
  assignedLocations: string[]
  canManageEmployees: boolean
  canManageAttendance: boolean
  canApproveLeave: boolean
  canManageHolidays: boolean
  canManagePayroll: boolean
  canViewReports: boolean
}

export interface AuthenticatedUser {
  id: string
  email: string
  fullName: string
  avatarUrl: string | null
  role: AppRole
  status: "Active" | "Inactive"
  hrPermissions: HrManagerPermissions | null
}

const ROLE_DEFAULT_ROUTES: Record<AppRole, string> = {
  Admin: "/",
  "HR Manager": "/",
  Employee: "/attendance",
}

export function isAppRole(value: unknown): value is AppRole {
  return value === "Admin" || value === "HR Manager" || value === "Employee"
}

export function getDefaultRouteForRole(role: AppRole): string {
  return ROLE_DEFAULT_ROUTES[role] ?? "/attendance"
}

export function sanitizeRedirectPath(
  nextPath: string | null | undefined
): string | null {
  if (!nextPath) return null
  const trimmed = nextPath.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null
  }
  if (trimmed === "/login" || trimmed.startsWith("/login?")) {
    return null
  }
  return trimmed
}

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/"
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function canAccessRoute(
  user: Pick<AuthenticatedUser, "role" | "hrPermissions">,
  pathname: string
): boolean {
  if (user.role === "Admin") {
    return true
  }

  if (matchesRoutePrefix(pathname, "/")) {
    return user.role === "HR Manager"
  }

  if (matchesRoutePrefix(pathname, "/employees")) {
    if (user.role !== "HR Manager") return false
    return user.hrPermissions ? user.hrPermissions.canManageEmployees : false
  }

  if (matchesRoutePrefix(pathname, "/payroll")) {
    if (user.role !== "HR Manager") return false
    return user.hrPermissions ? user.hrPermissions.canManagePayroll : false
  }

  if (matchesRoutePrefix(pathname, "/reports")) {
    if (user.role !== "HR Manager") return false
    return user.hrPermissions ? user.hrPermissions.canViewReports : false
  }

  if (
    matchesRoutePrefix(pathname, "/attendance") ||
    matchesRoutePrefix(pathname, "/holidays") ||
    matchesRoutePrefix(pathname, "/leave") ||
    matchesRoutePrefix(pathname, "/settings")
  ) {
    return true
  }

  return false
}

export function getPostLoginRedirect(
  user: Pick<AuthenticatedUser, "role" | "hrPermissions">,
  requestedNext?: string | null
): string {
  const safeNext = sanitizeRedirectPath(requestedNext)
  if (safeNext && canAccessRoute(user, safeNext)) {
    return safeNext
  }
  return getDefaultRouteForRole(user.role)
}
