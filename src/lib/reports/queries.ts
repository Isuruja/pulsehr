import type { SupabaseClient } from "@supabase/supabase-js"
import {
  findApplicableHoliday,
  findApprovedLeave,
  isScheduledWorkDay,
  resolveEmployeeSchedule,
} from "@/lib/attendance/evaluation"
import { formatColomboTime } from "@/lib/attendance/queries"
import { loadWorkSchedules } from "@/lib/attendance/schedules"
import type {
  ApprovedLeaveSpan,
  AttendanceVerificationMethod,
} from "@/lib/attendance/types"
import type { AttendanceStatus } from "@/lib/mock-attendance"
import { hasCapability, isWithinHrScope } from "@/lib/auth/permissions"
import type { AuthenticatedUser } from "@/lib/auth/roles"
import { getColomboTodayIso, loadHolidays } from "@/lib/holidays/queries"
import {
  buildAttendanceReportRows,
  buildDefaultDatePresets,
  buildDepartmentHeadcountComparison,
  buildEmployeeReportRows,
  buildLeaveReportRows,
  buildMonthlyStatistics,
  buildPayrollReportRows,
  enumerateMonthKeys,
  getMonthDateBounds,
  isValidMonthKey,
  shiftMonthKey,
  type ReportAttendanceInput,
  type ReportEmployeeInput,
  type ReportLeaveInput,
  type ReportPayrollRecordInput,
  type ReportPayrollRunInput,
} from "./aggregations"
import type {
  DashboardAttendanceChartPoint,
  DashboardAttendanceRecord,
  DashboardData,
  DashboardHolidayItem,
  DashboardKpiMetric,
  ReportsCapabilities,
  ReportsWorkspaceData,
} from "./types"

interface EmployeeDbRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  job_title: string
  employment_type: string
  status: string
  start_date: string
  deactivated_at: string | null
  location: string
  work_schedule_id: string | null
}

interface AttendanceDbRow {
  id: string
  employee_id: string
  attendance_date: string
  check_in_at: string | null
  work_minutes: number | null
  verification_method: string
  status: string
  is_holiday_excluded: boolean
}

interface LeaveDbRow {
  id: string
  employee_id: string
  leave_type: string
  start_date: string
  end_date: string
  status: string
}

interface PayrollRunDbRow {
  id: string
  month_label: string
  period_start: string
  period_end: string
  status: string
}

interface PayrollRecordDbRow {
  id: string
  payroll_run_id: string
  employee_id: string
  employee_code_snapshot: string
  full_name_snapshot: string
  department_snapshot: string
  basic_salary: number | string
  allowances_total: number | string
  attendance_adjustment_amount: number | string
  deductions_total: number | string
  gross_salary: number | string
  net_salary: number | string
}

function normalizeAttendanceStatus(value: string): AttendanceStatus {
  if (
    value === "Present" ||
    value === "Late" ||
    value === "On Leave" ||
    value === "Absent"
  ) {
    return value
  }
  return "Present"
}

function normalizeMethod(
  value: string,
  hasCheckIn: boolean
): AttendanceVerificationMethod {
  if (!hasCheckIn) return "—"
  if (value === "Face" || value === "PIN" || value === "System") {
    return value
  }
  return "PIN"
}

function normalizeLeaveStatus(
  value: string
): "Pending" | "Approved" | "Rejected" | "Cancelled" {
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

function normalizePayrollStatus(value: string): "Paid" | "Approved" | "Draft" {
  if (value === "Paid" || value === "Approved") return value
  return "Draft"
}

function formatScopeLabel(user: AuthenticatedUser): string {
  if (user.role === "Admin") {
    return "Full organization · All departments & locations"
  }
  if (user.role === "HR Manager") {
    const depts = user.hrPermissions?.assignedDepartments ?? []
    const locs = user.hrPermissions?.assignedLocations ?? []
    const deptText = depts.length > 0 ? depts.join(", ") : "All departments"
    const locText = locs.length > 0 ? ` · ${locs.join(", ")}` : ""
    return `Assigned scope: ${deptText}${locText}`
  }
  return "Restricted"
}

function filterScopedEmployees(
  rows: EmployeeDbRow[],
  user: AuthenticatedUser
): ReportEmployeeInput[] {
  return rows
    .filter((row) => {
      if (user.role === "Admin") return true
      if (user.role === "HR Manager") {
        return isWithinHrScope(user.hrPermissions, {
          department: row.department,
          location: row.location,
        })
      }
      return false
    })
    .map((row) => ({
      id: row.id,
      employeeCode: row.employee_code,
      fullName: row.full_name,
      department: row.department,
      jobTitle: row.job_title,
      employmentType: row.employment_type,
      status: row.status === "Inactive" ? "Inactive" : "Active",
      startDate: row.start_date,
      deactivatedAt: row.deactivated_at,
      location: row.location,
      workScheduleId: row.work_schedule_id,
    }))
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + deltaDays))
  return date.toISOString().slice(0, 10)
}

function formatShortChartDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  })
}

function formatShortWeekday(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
  })
}

function formatHolidayDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

/**
 * Loads live, role-scoped Dashboard KPIs, attendance chart series,
 * recent check-in activity, pending leave count, and upcoming holidays.
 */
export async function loadDashboardData(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<DashboardData> {
  const todayIso = getColomboTodayIso()
  const scopeLabel = formatScopeLabel(user)

  const canAddEmployee = hasCapability(user, "employees:write")
  const canRecordCheckIn =
    user.role === "Admin" || hasCapability(user, "attendance:write")
  const canReviewLeave =
    user.role === "Admin" || hasCapability(user, "leave:approve")
  const canExportReport = hasCapability(user, "reports:view")

  if (user.role !== "Admin" && user.role !== "HR Manager") {
    return {
      todayIso,
      scopeLabel,
      kpis: [],
      attendanceChart: { week: [], twoWeeks: [] },
      recentAttendance: [],
      pendingLeaveCount: 0,
      upcomingHolidays: [],
      canAddEmployee: false,
      canRecordCheckIn: false,
      canReviewLeave: false,
      canExportReport: false,
      error: "You do not have permission to view the HR dashboard.",
    }
  }

  const lookbackStartIso = shiftIsoDate(todayIso, -40)

  const [
    { data: empRows, error: empError },
    { schedules, error: schedError },
    { holidays, error: holError },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, job_title, employment_type, status, start_date, deactivated_at, location, work_schedule_id"
      )
      .order("full_name", { ascending: true })
      .returns<EmployeeDbRow[]>(),
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
  ])

  if (empError || schedError || holError) {
    return {
      todayIso,
      scopeLabel,
      kpis: [],
      attendanceChart: { week: [], twoWeeks: [] },
      recentAttendance: [],
      pendingLeaveCount: 0,
      upcomingHolidays: [],
      canAddEmployee,
      canRecordCheckIn,
      canReviewLeave,
      canExportReport,
      error:
        empError?.message ??
        schedError ??
        holError ??
        "Failed to load dashboard data.",
    }
  }

  const scopedEmployees = filterScopedEmployees(empRows ?? [], user)
  const employeeIds = scopedEmployees.map((e) => e.id)

  let attRows: AttendanceDbRow[] = []
  let leaveRows: LeaveDbRow[] = []

  if (employeeIds.length > 0) {
    const [{ data: attData }, { data: leaveData }] = await Promise.all([
      supabase
        .from("attendance_records")
        .select(
          "id, employee_id, attendance_date, check_in_at, work_minutes, verification_method, status, is_holiday_excluded"
        )
        .in("employee_id", employeeIds)
        .gte("attendance_date", lookbackStartIso)
        .lte("attendance_date", todayIso)
        .order("attendance_date", { ascending: false })
        .order("check_in_at", { ascending: false })
        .returns<AttendanceDbRow[]>(),
      supabase
        .from("leave_requests")
        .select("id, employee_id, leave_type, start_date, end_date, status")
        .in("employee_id", employeeIds)
        .in("status", ["Approved", "Pending"])
        .returns<LeaveDbRow[]>(),
    ])

    attRows = attData ?? []
    leaveRows = leaveData ?? []
  }

  const approvedLeaves: ApprovedLeaveSpan[] = leaveRows
    .filter((l) => l.status === "Approved")
    .map((l) => ({
      id: l.id,
      employeeId: l.employee_id,
      leaveType: l.leave_type,
      startDate: l.start_date,
      endDate: l.end_date,
    }))

  const pendingLeaveCount = leaveRows.filter((l) => l.status === "Pending").length

  const activeEmployees = scopedEmployees.filter((e) => e.status === "Active")
  const inactiveEmployeesCount = scopedEmployees.length - activeEmployees.length
  const currentMonthPrefix = todayIso.slice(0, 7)
  const newHiresThisMonth = scopedEmployees.filter((e) =>
    e.startDate.startsWith(currentMonthPrefix)
  ).length

  const todayRecordByEmp = new Map<string, AttendanceDbRow>()
  for (const rec of attRows) {
    if (rec.attendance_date === todayIso && !todayRecordByEmp.has(rec.employee_id)) {
      todayRecordByEmp.set(rec.employee_id, rec)
    }
  }

  let presentToday = 0
  let lateToday = 0
  let onLeaveToday = 0
  let unscheduledAbsentToday = 0

  const recentAttendance: DashboardAttendanceRecord[] = []

  for (const emp of activeEmployees) {
    const rec = todayRecordByEmp.get(emp.id)
    const schedule = resolveEmployeeSchedule(
      { workScheduleId: emp.workScheduleId, location: emp.location },
      schedules
    )
    const holiday = findApplicableHoliday(todayIso, emp.location, holidays)
    const leave = findApprovedLeave(emp.id, todayIso, approvedLeaves)
    const scheduledWorkDay = isScheduledWorkDay(todayIso, schedule)

    let effectiveStatus: AttendanceStatus = "Absent"
    let checkIn = "—"
    let method: AttendanceVerificationMethod = "—"

    if (rec) {
      effectiveStatus = normalizeAttendanceStatus(rec.status)
      const hasCheckIn = Boolean(rec.check_in_at)
      checkIn = formatColomboTime(rec.check_in_at)
      method = normalizeMethod(rec.verification_method, hasCheckIn)
    } else if (leave) {
      effectiveStatus = "On Leave"
    }

    if (effectiveStatus === "Present") {
      presentToday += 1
    } else if (effectiveStatus === "Late") {
      presentToday += 1
      lateToday += 1
    } else if (effectiveStatus === "On Leave") {
      onLeaveToday += 1
    } else if (!holiday && scheduledWorkDay) {
      unscheduledAbsentToday += 1
    }

    if (rec || leave || (!holiday && scheduledWorkDay)) {
      recentAttendance.push({
        id: rec?.id ?? `today-${emp.id}`,
        employeeCode: emp.employeeCode,
        name: emp.fullName,
        role: emp.jobTitle,
        department: emp.department,
        checkIn,
        method,
        status: effectiveStatus,
      })
    }
  }

  // Put checked-in employees first, then On Leave, then Absent
  recentAttendance.sort((a, b) => {
    const rank = (s: AttendanceStatus) =>
      s === "Present" || s === "Late" ? 0 : s === "On Leave" ? 1 : 2
    const diff = rank(a.status) - rank(b.status)
    if (diff !== 0) return diff
    return a.name.localeCompare(b.name)
  })

  const absentTotalToday = onLeaveToday + unscheduledAbsentToday
  const activeCount = activeEmployees.length
  const attendancePct =
    activeCount > 0 ? ((presentToday / activeCount) * 100).toFixed(1) : "0.0"
  const absentPct =
    activeCount > 0 ? ((absentTotalToday / activeCount) * 100).toFixed(1) : "0.0"
  const latePct =
    presentToday > 0 ? ((lateToday / presentToday) * 100).toFixed(1) : "0.0"

  const kpis: DashboardKpiMetric[] = [
    {
      id: "total-employees",
      label: "Total Employees",
      value: String(scopedEmployees.length),
      delta: `+${newHiresThisMonth} this month`,
      detail: `${activeCount} active · ${inactiveEmployeesCount} inactive`,
      tone: "neutral",
    },
    {
      id: "present-today",
      label: "Present Today",
      value: String(presentToday),
      delta: `${attendancePct}% attendance`,
      detail:
        activeCount > 0
          ? `${presentToday} of ${activeCount} active staff`
          : "No active employees in scope",
      tone: "positive",
    },
    {
      id: "absent-today",
      label: "Absent Today",
      value: String(absentTotalToday),
      delta: `${absentPct}% of active`,
      detail: `${onLeaveToday} approved leave · ${unscheduledAbsentToday} unscheduled`,
      tone: "neutral",
    },
    {
      id: "late-arrivals",
      label: "Late Arrivals",
      value: String(lateToday),
      delta: `${latePct}% of present`,
      detail: "Checked in past schedule grace",
      tone: "neutral",
    },
  ]

  // Build daily present counts for the last 20 weekdays (for week & twoWeeks chart views)
  const presentCountByDate = new Map<string, number>()
  for (const rec of attRows) {
    if (rec.status === "Present" || rec.status === "Late") {
      presentCountByDate.set(
        rec.attendance_date,
        (presentCountByDate.get(rec.attendance_date) ?? 0) + 1
      )
    }
  }

  const weekdayDates: string[] = []
  let cursor = todayIso
  let guard = 0
  while (weekdayDates.length < 20 && guard < 40) {
    const [y, m, d] = cursor.split("-").map(Number)
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    if (dow !== 0 && dow !== 6) {
      weekdayDates.unshift(cursor)
    }
    cursor = shiftIsoDate(cursor, -1)
    guard += 1
  }

  const last5 = weekdayDates.slice(-5)
  const prev5 = weekdayDates.slice(-10, -5)
  const weekChart: DashboardAttendanceChartPoint[] = last5.map((dateIso, idx) => ({
    label: formatShortWeekday(dateIso),
    present: presentCountByDate.get(dateIso) ?? 0,
    previous: prev5[idx] ? presentCountByDate.get(prev5[idx]) ?? 0 : 0,
  }))

  const last10 = weekdayDates.slice(-10)
  const prev10 = weekdayDates.slice(-20, -10)
  const twoWeeksChart: DashboardAttendanceChartPoint[] = last10.map(
    (dateIso, idx) => ({
      label: formatShortChartDate(dateIso),
      present: presentCountByDate.get(dateIso) ?? 0,
      previous: prev10[idx] ? presentCountByDate.get(prev10[idx]) ?? 0 : 0,
    })
  )

  const upcomingHolidays: DashboardHolidayItem[] = holidays
    .filter((h) => h.status === "Active" && h.date >= todayIso)
    .slice(0, 4)
    .map((h) => ({
      id: h.id,
      name: h.name,
      date: formatHolidayDisplayDate(h.date),
      type: h.category,
    }))

  return {
    todayIso,
    scopeLabel,
    kpis,
    attendanceChart: {
      week: weekChart,
      twoWeeks: twoWeeksChart,
    },
    recentAttendance: recentAttendance.slice(0, 12),
    pendingLeaveCount,
    upcomingHolidays,
    canAddEmployee,
    canRecordCheckIn,
    canReviewLeave,
    canExportReport,
    error: null,
  }
}

/**
 * Loads role-scoped Reports & Analytics data from Supabase for the requested month window.
 */
export async function loadReportsWorkspaceData(
  supabase: SupabaseClient,
  user: AuthenticatedUser,
  options?: { fromMonth?: string; toMonth?: string }
): Promise<ReportsWorkspaceData> {
  const todayIso = getColomboTodayIso()
  const currentMonthKey = todayIso.slice(0, 7)
  const defaultFrom = shiftMonthKey(currentMonthKey, -5)

  const fromMonth =
    options?.fromMonth && isValidMonthKey(options.fromMonth)
      ? options.fromMonth
      : defaultFrom
  const toMonth =
    options?.toMonth && isValidMonthKey(options.toMonth)
      ? options.toMonth
      : currentMonthKey
  const normalizedFrom = fromMonth <= toMonth ? fromMonth : toMonth
  const normalizedTo = fromMonth <= toMonth ? toMonth : fromMonth

  const capabilities: ReportsCapabilities = {
    canViewAttendance: hasCapability(user, "reports:view"),
    canViewEmployees: hasCapability(user, "reports:view"),
    canViewLeave: hasCapability(user, "reports:view"),
    canViewPayroll:
      hasCapability(user, "reports:view") && hasCapability(user, "payroll:read"),
  }

  const datePresets = buildDefaultDatePresets(currentMonthKey)
  const scopeLabel = formatScopeLabel(user)

  if (!hasCapability(user, "reports:view")) {
    return {
      todayIso,
      currentMonthKey,
      loadedFromMonth: normalizedFrom,
      loadedToMonth: normalizedTo,
      scopeLabel,
      actorName: user.fullName,
      departments: [],
      datePresets,
      capabilities: {
        canViewAttendance: false,
        canViewEmployees: false,
        canViewLeave: false,
        canViewPayroll: false,
      },
      monthlyStatistics: [],
      departmentHeadcount: [],
      attendanceRows: [],
      employeeRows: [],
      leaveRows: [],
      payrollRows: [],
      exportHistory: [],
      error: "You do not have permission to view reports and analytics.",
    }
  }

  const monthKeys = enumerateMonthKeys(normalizedFrom, normalizedTo)
  const { start: rangeStart } = getMonthDateBounds(normalizedFrom)
  const { end: rangeEnd } = getMonthDateBounds(normalizedTo)

  const [
    { data: empRows, error: empError },
    { schedules, error: schedError },
    { holidays, error: holError },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, job_title, employment_type, status, start_date, deactivated_at, location, work_schedule_id"
      )
      .order("full_name", { ascending: true })
      .returns<EmployeeDbRow[]>(),
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
  ])

  if (empError || schedError || holError) {
    return {
      todayIso,
      currentMonthKey,
      loadedFromMonth: normalizedFrom,
      loadedToMonth: normalizedTo,
      scopeLabel,
      actorName: user.fullName,
      departments: [],
      datePresets,
      capabilities,
      monthlyStatistics: [],
      departmentHeadcount: [],
      attendanceRows: [],
      employeeRows: [],
      leaveRows: [],
      payrollRows: [],
      exportHistory: [],
      error:
        empError?.message ??
        schedError ??
        holError ??
        "Failed to load reports data.",
    }
  }

  const scopedEmployees = filterScopedEmployees(empRows ?? [], user)
  const employeeIds = scopedEmployees.map((e) => e.id)
  const departmentSet = new Set(scopedEmployees.map((e) => e.department))
  const departments = Array.from(departmentSet).sort((a, b) => a.localeCompare(b))

  let attendanceRecords: ReportAttendanceInput[] = []
  let leaveRequests: ReportLeaveInput[] = []
  let payrollRuns: ReportPayrollRunInput[] = []
  let payrollRecords: ReportPayrollRecordInput[] = []

  if (employeeIds.length > 0) {
    const [attResult, leaveResult, payrollRunsResult, payrollRecordsResult] =
      await Promise.all([
        supabase
          .from("attendance_records")
          .select(
            "id, employee_id, attendance_date, check_in_at, work_minutes, verification_method, status, is_holiday_excluded"
          )
          .in("employee_id", employeeIds)
          .gte("attendance_date", rangeStart)
          .lte("attendance_date", rangeEnd)
          .returns<AttendanceDbRow[]>(),
        supabase
          .from("leave_requests")
          .select("id, employee_id, leave_type, start_date, end_date, status")
          .in("employee_id", employeeIds)
          .gte("end_date", rangeStart)
          .lte("start_date", rangeEnd)
          .returns<LeaveDbRow[]>(),
        capabilities.canViewPayroll
          ? supabase
              .from("payroll_runs")
              .select("id, month_label, period_start, period_end, status")
              .gte("period_start", rangeStart)
              .lte("period_start", rangeEnd)
              .order("period_start", { ascending: false })
              .returns<PayrollRunDbRow[]>()
          : Promise.resolve({ data: [] as PayrollRunDbRow[] }),
        capabilities.canViewPayroll
          ? supabase
              .from("payroll_records")
              .select(
                "id, payroll_run_id, employee_id, employee_code_snapshot, full_name_snapshot, department_snapshot, basic_salary, allowances_total, attendance_adjustment_amount, deductions_total, gross_salary, net_salary"
              )
              .in("employee_id", employeeIds)
              .returns<PayrollRecordDbRow[]>()
          : Promise.resolve({ data: [] as PayrollRecordDbRow[] }),
      ])

    attendanceRecords = (attResult.data ?? []).map((r) => ({
      id: r.id,
      employeeId: r.employee_id,
      attendanceDate: r.attendance_date,
      checkInAt: r.check_in_at,
      workMinutes: r.work_minutes,
      status: normalizeAttendanceStatus(r.status),
      isHolidayExcluded: r.is_holiday_excluded,
    }))

    leaveRequests = (leaveResult.data ?? []).map((r) => ({
      id: r.id,
      employeeId: r.employee_id,
      leaveType: r.leave_type,
      startDate: r.start_date,
      endDate: r.end_date,
      status: normalizeLeaveStatus(r.status),
    }))

    payrollRuns = (payrollRunsResult.data ?? []).map((r) => ({
      id: r.id,
      monthLabel: r.month_label,
      periodStart: r.period_start,
      periodEnd: r.period_end,
      status: normalizePayrollStatus(r.status),
    }))

    payrollRecords = (payrollRecordsResult.data ?? []).map((r) => ({
      id: r.id,
      payrollRunId: r.payroll_run_id,
      employeeId: r.employee_id,
      employeeCode: r.employee_code_snapshot,
      fullName: r.full_name_snapshot,
      department: r.department_snapshot,
      basicSalary: Number(r.basic_salary) || 0,
      allowancesTotal: Number(r.allowances_total) || 0,
      attendanceAdjustmentAmount: Number(r.attendance_adjustment_amount) || 0,
      deductionsTotal: Number(r.deductions_total) || 0,
      grossSalary: Number(r.gross_salary) || 0,
      netSalary: Number(r.net_salary) || 0,
    }))
  }

  const approvedLeaves: ApprovedLeaveSpan[] = leaveRequests
    .filter((l) => l.status === "Approved")
    .map((l) => ({
      id: l.id,
      employeeId: l.employeeId,
      leaveType: l.leaveType,
      startDate: l.startDate,
      endDate: l.endDate,
    }))

  const attendanceRows = buildAttendanceReportRows({
    monthKeys,
    todayIso,
    employees: scopedEmployees,
    attendanceRecords,
    approvedLeaves,
    holidays,
    schedules,
  })

  const leaveRows = buildLeaveReportRows({
    monthKeys,
    employees: scopedEmployees,
    leaveRequests,
    holidays,
    schedules,
  })

  const payrollRows = capabilities.canViewPayroll
    ? buildPayrollReportRows({
        monthKeys,
        payrollRuns,
        payrollRecords,
      })
    : []

  const employeeRows = buildEmployeeReportRows({
    employees: scopedEmployees,
    attendanceRecords,
    leaveRequests,
    payrollRecords,
    holidays,
    schedules,
  })

  const monthlyStatistics = buildMonthlyStatistics({
    monthKeys,
    todayIso,
    employees: scopedEmployees,
    attendanceRows,
    attendanceRecords,
    leaveRows,
    leaveRequests,
    payrollRows,
    holidays,
  })

  const departmentHeadcount = buildDepartmentHeadcountComparison(
    scopedEmployees,
    todayIso
  )

  return {
    todayIso,
    currentMonthKey,
    loadedFromMonth: normalizedFrom,
    loadedToMonth: normalizedTo,
    scopeLabel,
    actorName: user.fullName,
    departments,
    datePresets,
    capabilities,
    monthlyStatistics,
    departmentHeadcount,
    attendanceRows,
    employeeRows,
    leaveRows,
    payrollRows,
    exportHistory: [],
    error: null,
  }
}
