import type { AppRole, AuthenticatedUser, HrManagerPermissions } from "./roles"

export type PermissionCapability =
  | "system:manage"
  | "accounts:manage"
  | "audit:read"
  | "employees:read"
  | "employees:write"
  | "attendance:read"
  | "attendance:write"
  | "holidays:read"
  | "holidays:write"
  | "leave:read"
  | "leave:approve"
  | "payroll:read"
  | "payroll:write"
  | "reports:view"
  | "settings:company"
  | "settings:schedules"

export interface PermissionScope {
  department?: string | null
  location?: string | null
  targetProfileId?: string | null
  targetRole?: AppRole | null
}

export type AccountOperation =
  | "create_employee"
  | "update_employee"
  | "deactivate_employee"
  | "change_role"
  | "manage_hr_permissions"
  | "toggle_account_status"
  | "link_profile"

export type AuthorizedSettingsSection =
  | "profile"
  | "notifications"
  | "company"
  | "users-roles"
  | "attendance"
  | "schedules"
  | "holidays"
  | "payroll"

const ADMIN_ONLY_CAPABILITIES = new Set<PermissionCapability>([
  "system:manage",
  "accounts:manage",
  "audit:read",
  "settings:company",
])

/**
 * Checks whether a department/location falls within an HR Manager's assigned scope.
 * Empty assigned arrays mean all departments/locations are in scope for that dimension.
 */
export function isWithinHrScope(
  hrPermissions: HrManagerPermissions | null | undefined,
  scope?: Pick<PermissionScope, "department" | "location">
): boolean {
  if (!hrPermissions) return false

  const department = scope?.department?.trim()
  if (
    department &&
    hrPermissions.assignedDepartments.length > 0 &&
    !hrPermissions.assignedDepartments.includes(department)
  ) {
    return false
  }

  const location = scope?.location?.trim()
  if (
    location &&
    hrPermissions.assignedLocations.length > 0 &&
    !hrPermissions.assignedLocations.includes(location)
  ) {
    return false
  }

  return true
}

/**
 * Evaluates whether an active user has a given capability (and optional scope).
 * Fails closed for inactive users or missing HR Manager permissions.
 */
export function hasCapability(
  user: Pick<AuthenticatedUser, "id" | "role" | "status" | "hrPermissions">,
  capability: PermissionCapability,
  scope?: PermissionScope
): boolean {
  if (user.status !== "Active") {
    return false
  }

  if (user.role === "Admin") {
    return true
  }

  if (ADMIN_ONLY_CAPABILITIES.has(capability)) {
    return false
  }

  if (user.role === "Employee") {
    // Employees have read-only access to public holidays and self-service only.
    if (capability === "holidays:read") {
      return true
    }
    if (
      scope?.targetProfileId &&
      scope.targetProfileId === user.id &&
      (capability === "employees:read" ||
        capability === "attendance:read" ||
        capability === "leave:read" ||
        capability === "payroll:read")
    ) {
      return true
    }
    return false
  }

  // HR Manager
  const perms = user.hrPermissions
  if (!perms) {
    return false
  }

  if (!isWithinHrScope(perms, scope)) {
    return false
  }

  switch (capability) {
    case "employees:read":
    case "employees:write":
    case "settings:schedules":
      return perms.canManageEmployees
    case "attendance:read":
    case "attendance:write":
      return perms.canManageAttendance
    case "holidays:read":
      return true
    case "holidays:write":
      return perms.canManageHolidays
    case "leave:read":
    case "leave:approve":
      return perms.canApproveLeave
    case "payroll:read":
    case "payroll:write":
      return perms.canManagePayroll
    case "reports:view":
      return perms.canViewReports
    default:
      return false
  }
}

/**
 * Checks whether the actor may read or write a specific employee record.
 */
export function canAccessEmployeeRecord(
  user: Pick<AuthenticatedUser, "id" | "role" | "status" | "hrPermissions">,
  target: {
    profileId?: string | null
    department?: string | null
    location?: string | null
  },
  mode: "read" | "write"
): boolean {
  if (user.status !== "Active") return false
  if (user.role === "Admin") return true

  if (mode === "read" && target.profileId && target.profileId === user.id) {
    return true
  }

  if (user.role !== "HR Manager" || !user.hrPermissions) {
    return false
  }

  if (!isWithinHrScope(user.hrPermissions, target)) {
    return false
  }

  if (mode === "write") {
    return user.hrPermissions.canManageEmployees
  }

  return (
    user.hrPermissions.canManageEmployees ||
    user.hrPermissions.canManageAttendance ||
    user.hrPermissions.canApproveLeave ||
    user.hrPermissions.canManagePayroll
  )
}

/**
 * Enforces account-management boundaries to prevent unauthorized role changes,
 * Admin account tampering, self-deactivation, or out-of-scope employee edits.
 */
export function canManageEmployeeAccount(
  actor: Pick<AuthenticatedUser, "id" | "role" | "status" | "hrPermissions">,
  target: {
    profileId?: string | null
    role?: AppRole | null
    department?: string | null
    location?: string | null
  },
  operation: AccountOperation
): { allowed: boolean; reason?: string } {
  if (actor.status !== "Active") {
    return { allowed: false, reason: "Your account is inactive." }
  }

  if (
    operation === "change_role" ||
    operation === "manage_hr_permissions" ||
    operation === "toggle_account_status" ||
    operation === "link_profile"
  ) {
    if (actor.role !== "Admin") {
      return {
        allowed: false,
        reason: "Only an Admin can manage user roles, permissions, or account status.",
      }
    }
    if (
      (operation === "toggle_account_status" || operation === "change_role") &&
      target.profileId === actor.id
    ) {
      return {
        allowed: false,
        reason: "You cannot deactivate or demote your own Admin account.",
      }
    }
    return { allowed: true }
  }

  // Employee creation, detail updates, and employee deactivation
  if (actor.role === "Admin") {
    if (
      operation === "deactivate_employee" &&
      target.profileId &&
      target.profileId === actor.id
    ) {
      return {
        allowed: false,
        reason: "You cannot deactivate your own employee record.",
      }
    }
    return { allowed: true }
  }

  if (actor.role === "Employee") {
    return {
      allowed: false,
      reason: "Employees cannot manage other employee records or accounts.",
    }
  }

  // HR Manager
  if (!actor.hrPermissions || !actor.hrPermissions.canManageEmployees) {
    return {
      allowed: false,
      reason: "Your HR Manager role does not include employee management permission.",
    }
  }

  if (target.role === "Admin") {
    return {
      allowed: false,
      reason: "HR Managers cannot modify or deactivate an Admin account.",
    }
  }

  if (
    operation === "deactivate_employee" &&
    target.profileId &&
    target.profileId === actor.id
  ) {
    return {
      allowed: false,
      reason: "You cannot deactivate your own employee record.",
    }
  }

  if (!isWithinHrScope(actor.hrPermissions, target)) {
    return {
      allowed: false,
      reason:
        "Target employee is outside your assigned HR department or location scope.",
    }
  }

  return { allowed: true }
}

/**
 * Returns the Settings sections a verified user is authorized to view/access.
 */
export function getAuthorizedSettingsSections(
  user: Pick<AuthenticatedUser, "role" | "status" | "hrPermissions">
): AuthorizedSettingsSection[] {
  if (user.status !== "Active") return []

  if (user.role === "Admin") {
    return [
      "profile",
      "notifications",
      "company",
      "users-roles",
      "attendance",
      "schedules",
      "holidays",
      "payroll",
    ]
  }

  if (user.role === "HR Manager") {
    const sections: AuthorizedSettingsSection[] = ["profile", "notifications"]
    const perms = user.hrPermissions
    if (!perms) return sections

    if (perms.canManageAttendance) sections.push("attendance")
    if (perms.canManageEmployees) sections.push("schedules")
    if (perms.canManageHolidays) sections.push("holidays")
    if (perms.canManagePayroll) sections.push("payroll")
    return sections
  }

  return ["profile", "notifications"]
}
