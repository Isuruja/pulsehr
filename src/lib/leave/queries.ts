import type { SupabaseClient } from "@supabase/supabase-js"
import { resolveEmployeeSchedule } from "@/lib/attendance/evaluation"
import { loadWorkSchedules } from "@/lib/attendance/schedules"
import { isWithinHrScope } from "@/lib/auth/permissions"
import type { AuthenticatedUser } from "@/lib/auth/roles"
import { getColomboTodayIso, loadHolidays } from "@/lib/holidays/queries"
import {
  LEAVE_TYPE_META,
  LEAVE_TYPES,
  PAID_LEAVE_TYPES,
  type EmployeeLeaveProfile,
  type LeaveBalanceItem,
  type LeaveRequestItem,
  type LeaveStatus,
  type LeaveType,
  type LeaveWorkspaceData,
} from "./types"

interface EmployeeRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  location: string
  job_title: string
  status: string
  work_schedule_id: string | null
}

interface LeavePolicyRow {
  leave_type: string
  default_annual_allowance: number | string | null
}

interface LeaveBalanceRow {
  employee_id: string
  leave_year: number
  leave_type: string
  allocated_days: number | string
  used_days: number | string
  pending_days: number | string
}

interface LeaveRequestRow {
  id: string
  employee_id: string
  leave_type: string
  start_date: string
  end_date: string
  days_count: number | string
  excluded_holiday_names: string[] | null
  reason: string
  status: string
  submitted_at: string
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  cancelled_at: string | null
}

interface ReviewerProfileRow {
  id: string
  full_name: string
}

function normalizeLeaveType(value: string): LeaveType {
  if ((LEAVE_TYPES as readonly string[]).includes(value)) {
    return value as LeaveType
  }
  return "Annual Leave"
}

function normalizeLeaveStatus(value: string): LeaveStatus {
  if (
    value === "Pending" ||
    value === "Approved" ||
    value === "Rejected" ||
    value === "Cancelled"
  ) {
    return value
  }
  return "Pending"
}

function formatScopeLabel(user: AuthenticatedUser): string {
  if (user.role === "Admin") {
    return "Full organization access · All departments"
  }
  if (user.role === "HR Manager") {
    if (!user.hrPermissions?.canApproveLeave) {
      return "Self-service leave only · Leave approval permission disabled"
    }
    const depts = user.hrPermissions.assignedDepartments
    const locs = user.hrPermissions.assignedLocations
    const deptText =
      depts.length > 0 ? depts.join(", ") : "All departments"
    const locText =
      locs.length > 0 ? ` · ${locs.join(", ")}` : ""
    return `Assigned scope: ${deptText}${locText}`
  }
  return "Self-service only · Own leave balances & requests"
}

function canUserAccessEmployeeLeave(
  user: AuthenticatedUser,
  employee: EmployeeRow
): boolean {
  if (user.status !== "Active") return false
  if (user.role === "Admin") return true
  if (employee.profile_id && employee.profile_id === user.id) return true
  if (user.role === "HR Manager" && user.hrPermissions?.canApproveLeave) {
    return isWithinHrScope(user.hrPermissions, {
      department: employee.department,
      location: employee.location,
    })
  }
  return false
}

export async function loadLeaveWorkspaceData(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<LeaveWorkspaceData> {
  const todayIso = getColomboTodayIso()
  const leaveYear = Number(todayIso.slice(0, 4)) || 2026

  const baseUser = {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    scopeLabel: formatScopeLabel(user),
    canApproveLeave:
      user.role === "Admin" ||
      (user.role === "HR Manager" && Boolean(user.hrPermissions?.canApproveLeave)),
    assignedDepartments: user.hrPermissions?.assignedDepartments ?? [],
  }

  let empQuery = supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, full_name, department, location, job_title, status, work_schedule_id"
    )
    .order("full_name", { ascending: true })

  if (
    user.role === "Employee" ||
    (user.role === "HR Manager" && !user.hrPermissions?.canApproveLeave)
  ) {
    empQuery = empQuery.eq("profile_id", user.id)
  }

  const [
    { data: empRows, error: empError },
    { schedules, error: schedError },
    { holidays, error: holError },
    { data: policyRows },
  ] = await Promise.all([
    empQuery.returns<EmployeeRow[]>(),
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
    supabase
      .from("leave_policies")
      .select("leave_type, default_annual_allowance")
      .eq("status", "Active")
      .returns<LeavePolicyRow[]>(),
  ])

  if (empError || schedError || holError) {
    return {
      todayIso,
      leaveYear,
      currentUser: baseUser,
      currentEmployeeId: null,
      profiles: [],
      requests: [],
      holidays,
      departments: [],
      error:
        empError?.message ??
        schedError ??
        holError ??
        "Failed to load leave management data.",
    }
  }

  const accessibleEmployees = (empRows ?? []).filter((row) =>
    canUserAccessEmployeeLeave(user, row)
  )

  const currentEmployee =
    accessibleEmployees.find((e) => e.profile_id === user.id) ?? null

  if (accessibleEmployees.length === 0) {
    return {
      todayIso,
      leaveYear,
      currentUser: baseUser,
      currentEmployeeId: null,
      profiles: [],
      requests: [],
      holidays,
      departments: [],
      error: null,
    }
  }

  const employeeIds = accessibleEmployees.map((e) => e.id)

  const [
    { data: balanceRows, error: balanceError },
    { data: requestRows, error: requestError },
  ] = await Promise.all([
    supabase
      .from("leave_balances")
      .select(
        "employee_id, leave_year, leave_type, allocated_days, used_days, pending_days"
      )
      .in("employee_id", employeeIds)
      .eq("leave_year", leaveYear)
      .returns<LeaveBalanceRow[]>(),
    supabase
      .from("leave_requests")
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .in("employee_id", employeeIds)
      .order("submitted_at", { ascending: false })
      .returns<LeaveRequestRow[]>(),
  ])

  if (balanceError || requestError) {
    return {
      todayIso,
      leaveYear,
      currentUser: baseUser,
      currentEmployeeId: currentEmployee?.id ?? null,
      profiles: [],
      requests: [],
      holidays,
      departments: [],
      error:
        balanceError?.message ??
        requestError?.message ??
        "Failed to load leave records.",
    }
  }

  const reviewerIds = Array.from(
    new Set(
      (requestRows ?? [])
        .map((r) => r.reviewed_by)
        .filter((id): id is string => Boolean(id))
    )
  )

  const reviewerNameMap = new Map<string, string>()
  if (reviewerIds.length > 0) {
    const { data: reviewerProfiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", reviewerIds)
      .returns<ReviewerProfileRow[]>()

    for (const p of reviewerProfiles ?? []) {
      reviewerNameMap.set(p.id, p.full_name)
    }
  }

  const policyAllowanceMap = new Map<LeaveType, number>()
  for (const p of policyRows ?? []) {
    const type = normalizeLeaveType(p.leave_type)
    if (p.default_annual_allowance !== null) {
      policyAllowanceMap.set(type, Number(p.default_annual_allowance))
    }
  }

  const employeeById = new Map(accessibleEmployees.map((e) => [e.id, e]))

  const balanceMap = new Map<string, LeaveBalanceRow>()
  for (const row of balanceRows ?? []) {
    balanceMap.set(`${row.employee_id}:${row.leave_type}`, row)
  }

  const requests: LeaveRequestItem[] = (requestRows ?? [])
    .map((row): LeaveRequestItem | null => {
      const emp = employeeById.get(row.employee_id)
      if (!emp) return null
      const reviewerName = row.reviewed_by
        ? reviewerNameMap.get(row.reviewed_by) ??
          (row.reviewed_by === user.id ? user.fullName : "HR / Admin")
        : undefined
      return {
        id: row.id,
        employeeId: row.employee_id,
        employeeCode: emp.employee_code,
        employeeName: emp.full_name,
        department: emp.department,
        location: emp.location,
        jobTitle: emp.job_title,
        leaveType: normalizeLeaveType(row.leave_type),
        startDate: row.start_date,
        endDate: row.end_date,
        daysCount: Number(row.days_count),
        excludedHolidays: row.excluded_holiday_names ?? [],
        reason: row.reason,
        status: normalizeLeaveStatus(row.status),
        submittedAt: row.submitted_at.slice(0, 10),
        reviewedById: row.reviewed_by ?? undefined,
        reviewedBy: reviewerName,
        reviewedAt: row.reviewed_at ? row.reviewed_at.slice(0, 10) : undefined,
        reviewNote: row.review_note ?? undefined,
        cancelledAt: row.cancelled_at ? row.cancelled_at.slice(0, 10) : undefined,
      }
    })
    .filter((item): item is LeaveRequestItem => item !== null)

  const profiles: EmployeeLeaveProfile[] = accessibleEmployees.map((emp) => {
    const schedule = resolveEmployeeSchedule(
      { workScheduleId: emp.work_schedule_id, location: emp.location },
      schedules
    )
    const workDays = schedule?.workDays?.length
      ? schedule.workDays
      : [1, 2, 3, 4, 5]

    const empYearRequests = requests.filter(
      (r) =>
        r.employeeId === emp.id &&
        Number(r.startDate.slice(0, 4)) === leaveYear
    )

    const balances: LeaveBalanceItem[] = PAID_LEAVE_TYPES.map((type) => {
      const stored = balanceMap.get(`${emp.id}:${type}`)
      const allocated = stored
        ? Number(stored.allocated_days)
        : policyAllowanceMap.get(type) ??
          LEAVE_TYPE_META[type].defaultAllowance ??
          0

      const used = empYearRequests
        .filter((r) => r.leaveType === type && r.status === "Approved")
        .reduce((sum, r) => sum + r.daysCount, 0)

      const pending = empYearRequests
        .filter((r) => r.leaveType === type && r.status === "Pending")
        .reduce((sum, r) => sum + r.daysCount, 0)

      return {
        type,
        allocated,
        used,
        pending,
      }
    })

    const noPayDaysUsed = empYearRequests
      .filter((r) => r.leaveType === "No-Pay Leave" && r.status === "Approved")
      .reduce((sum, r) => sum + r.daysCount, 0)

    return {
      employeeId: emp.id,
      profileId: emp.profile_id,
      employeeCode: emp.employee_code,
      employeeName: emp.full_name,
      department: emp.department,
      location: emp.location,
      jobTitle: emp.job_title,
      status: emp.status === "Inactive" ? "Inactive" : "Active",
      workDays,
      balances,
      noPayDaysUsed,
    }
  })

  const departments = Array.from(
    new Set(accessibleEmployees.map((e) => e.department))
  ).sort((a, b) => a.localeCompare(b))

  return {
    todayIso,
    leaveYear,
    currentUser: baseUser,
    currentEmployeeId: currentEmployee?.id ?? null,
    profiles,
    requests,
    holidays,
    departments,
    error: null,
  }
}
