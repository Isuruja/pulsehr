import type { SupabaseClient } from "@supabase/supabase-js"
import { loadWorkSchedules } from "@/lib/attendance/schedules"
import type {
  ApprovedLeaveSpan,
  AttendanceRecordItem,
} from "@/lib/attendance/types"
import { hasCapability, isWithinHrScope } from "@/lib/auth/permissions"
import type { AuthenticatedUser } from "@/lib/auth/roles"
import { loadHolidays } from "@/lib/holidays/queries"
import { normalizePayrollPolicy } from "./calculations"
import {
  type EmployeePayrollRecord,
  type EmployeeSalaryStructure,
  type LeavePolicyInfo,
  type PaymentMethod,
  type PayrollEmployeeProfile,
  type PayrollLineItem,
  type PayrollPolicy,
  type PayrollRunStatus,
  type PayrollRunSummary,
  type PayrollWorkspaceData,
  type PayslipStatus,
} from "./types"

interface CompanySettingsRow {
  id: string
  payroll_policy: Record<string, unknown> | null
}

interface EmployeeDbRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  job_title: string
  location: string
  status: string
  start_date: string
  work_schedule_id: string | null
}

interface SalaryStructureDbRow {
  id: string
  employee_id: string
  currency: string
  basic_salary: number | string
  allowances: unknown
  fixed_deductions: unknown
  bank_name: string | null
  bank_account_masked: string | null
  payment_method: string
  epf_applicable: boolean
  etf_applicable: boolean
  effective_from: string
  effective_to: string | null
  status: string
}

interface PayrollRunDbRow {
  id: string
  run_code: string
  month_label: string
  period_start: string
  period_end: string
  pay_date: string
  status: string
  working_days: number
  holiday_count: number
  headcount: number
  total_basic: number | string
  total_allowances: number | string
  total_overtime?: number | string | null
  total_attendance_adjustments: number | string
  total_deductions: number | string
  total_gross: number | string
  total_net: number | string
  notes: string | null
  policy_snapshot?: Record<string, unknown> | null
  approved_by: string | null
  approved_at: string | null
  paid_at: string | null
}

interface PayrollRecordDbRow {
  id: string
  payroll_run_id: string
  employee_id: string
  salary_structure_id: string | null
  employee_code_snapshot: string
  full_name_snapshot: string
  department_snapshot: string
  job_title_snapshot: string
  employee_status_snapshot: string
  bank_name: string | null
  bank_account_masked: string | null
  payment_method: string
  basic_salary: number | string
  allowances: unknown
  allowances_total: number | string
  present_days: number
  paid_leave_days: number | string
  holiday_days_excluded: number
  unpaid_absence_days: number | string
  late_arrivals: number
  overtime_hours?: number | string | null
  overtime_amount?: number | string | null
  attendance_adjustment_amount: number | string
  attendance_adjustment_note: string | null
  deductions: unknown
  deductions_total: number | string
  epf_employee_amount: number | string
  epf_employer_amount: number | string
  etf_employer_amount: number | string
  gross_salary: number | string
  net_salary: number | string
  payslip_status: string
  issued_at: string | null
}

function parseLineItems(raw: unknown): PayrollLineItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is { label?: unknown; amount?: unknown } =>
        Boolean(item) && typeof item === "object"
    )
    .map((item) => ({
      label: typeof item.label === "string" ? item.label : "Item",
      amount: Number(item.amount) || 0,
    }))
    .filter((item) => item.label.trim().length > 0)
}

function formatShortMonth(periodStart: string): string {
  const [year, month] = periodStart.split("-").map(Number)
  if (!year || !month) return periodStart
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

function formatPeriodRange(periodStart: string, periodEnd: string): string {
  const start = new Date(`${periodStart}T00:00:00Z`)
  const end = new Date(`${periodEnd}T00:00:00Z`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${periodStart} – ${periodEnd}`
  }
  const fmtMonthDay = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  })
  return `${fmtMonthDay.format(start)} – ${fmtMonthDay.format(end)}, ${end.getUTCFullYear()}`
}

function mapSalaryStructure(row: SalaryStructureDbRow): EmployeeSalaryStructure {
  return {
    id: row.id,
    employeeId: row.employee_id,
    currency: row.currency,
    basicSalary: Number(row.basic_salary) || 0,
    allowances: parseLineItems(row.allowances),
    fixedDeductions: parseLineItems(row.fixed_deductions),
    bankName: row.bank_name,
    bankAccountMasked: row.bank_account_masked,
    paymentMethod:
      row.payment_method === "Cheque" ? "Cheque" : ("Bank Transfer" as PaymentMethod),
    epfApplicable: Boolean(row.epf_applicable),
    etfApplicable: Boolean(row.etf_applicable),
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    status: row.status === "Inactive" ? "Inactive" : "Active",
  }
}

function mapPayrollRun(row: PayrollRunDbRow): PayrollRunSummary {
  const status: PayrollRunStatus =
    row.status === "Paid"
      ? "Paid"
      : row.status === "Approved"
        ? "Approved"
        : "Draft"

  return {
    id: row.id,
    runCode: row.run_code,
    monthLabel: row.month_label,
    shortMonth: formatShortMonth(row.period_start),
    periodStart: row.period_start,
    periodEnd: row.period_end,
    periodRange: formatPeriodRange(row.period_start, row.period_end),
    payDate: row.pay_date,
    status,
    headcount: Number(row.headcount) || 0,
    workingDays: Number(row.working_days) || 0,
    holidayCount: Number(row.holiday_count) || 0,
    totalBasic: Number(row.total_basic) || 0,
    totalAllowances: Number(row.total_allowances) || 0,
    totalOvertime: Number(row.total_overtime) || 0,
    totalAttendanceAdjustments: Number(row.total_attendance_adjustments) || 0,
    totalDeductions: Number(row.total_deductions) || 0,
    totalGross: Number(row.total_gross) || 0,
    totalNet: Number(row.total_net) || 0,
    notes: row.notes ?? "",
    policySnapshot:
      row.policy_snapshot && typeof row.policy_snapshot === "object"
        ? normalizePayrollPolicy(row.policy_snapshot)
        : null,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    paidAt: row.paid_at,
  }
}

function mapPayrollRecord(row: PayrollRecordDbRow): EmployeePayrollRecord {
  const payslipStatus: PayslipStatus =
    row.payslip_status === "Issued"
      ? "Issued"
      : row.payslip_status === "Pending"
        ? "Pending"
        : "Draft"

  return {
    id: row.id,
    runId: row.payroll_run_id,
    employeeId: row.employee_id,
    salaryStructureId: row.salary_structure_id,
    employeeCode: row.employee_code_snapshot,
    fullName: row.full_name_snapshot,
    department: row.department_snapshot,
    jobTitle: row.job_title_snapshot,
    employeeStatus:
      row.employee_status_snapshot === "Inactive" ? "Inactive" : "Active",
    bankName: row.bank_name ?? "Not configured",
    bankAccountMasked: row.bank_account_masked ?? "••••",
    paymentMethod:
      row.payment_method === "Cheque" ? "Cheque" : ("Bank Transfer" as PaymentMethod),
    basicSalary: Number(row.basic_salary) || 0,
    allowances: parseLineItems(row.allowances),
    allowancesTotal: Number(row.allowances_total) || 0,
    attendanceAdjustment: {
      presentDays: Number(row.present_days) || 0,
      paidLeaveDays: Number(row.paid_leave_days) || 0,
      holidayDaysExcluded: Number(row.holiday_days_excluded) || 0,
      unpaidAbsenceDays: Number(row.unpaid_absence_days) || 0,
      lateArrivals: Number(row.late_arrivals) || 0,
      overtimeHours: Number(row.overtime_hours) || 0,
      overtimeAmount: Number(row.overtime_amount) || 0,
      adjustmentAmount: Number(row.attendance_adjustment_amount) || 0,
      note: row.attendance_adjustment_note ?? "",
    },
    deductions: parseLineItems(row.deductions),
    deductionsTotal: Number(row.deductions_total) || 0,
    epfEmployeeAmount: Number(row.epf_employee_amount) || 0,
    epfEmployerAmount: Number(row.epf_employer_amount) || 0,
    etfEmployerAmount: Number(row.etf_employer_amount) || 0,
    grossSalary: Number(row.gross_salary) || 0,
    netSalary: Number(row.net_salary) || 0,
    payslipStatus,
    issuedAt: row.issued_at,
  }
}

export async function loadPayrollPolicy(
  supabase: SupabaseClient
): Promise<{ settingsId: string | null; policy: PayrollPolicy }> {
  const { data } = await supabase
    .from("company_settings")
    .select("id, payroll_policy")
    .limit(1)
    .maybeSingle<CompanySettingsRow>()

  return {
    settingsId: data?.id ?? null,
    policy: normalizePayrollPolicy(data?.payroll_policy),
  }
}

export async function loadScopedPayrollEmployees(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<PayrollEmployeeProfile[]> {
  const [{ data: empRows }, { data: salRows }] = await Promise.all([
    supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, job_title, location, status, start_date, work_schedule_id"
      )
      .order("employee_code", { ascending: true }),
    supabase
      .from("employee_salary_structures")
      .select(
        "id, employee_id, currency, basic_salary, allowances, fixed_deductions, bank_name, bank_account_masked, payment_method, epf_applicable, etf_applicable, effective_from, effective_to, status"
      )
      .eq("status", "Active")
      .is("effective_to", null),
  ])

  const salaryByEmployeeId = new Map<string, EmployeeSalaryStructure>()
  for (const row of (salRows ?? []) as SalaryStructureDbRow[]) {
    salaryByEmployeeId.set(row.employee_id, mapSalaryStructure(row))
  }

  const allEmployees = ((empRows ?? []) as EmployeeDbRow[]).map((row) => ({
    id: row.id,
    profileId: row.profile_id,
    employeeCode: row.employee_code,
    name: row.full_name,
    role: "Employee" as const,
    department: row.department,
    jobTitle: row.job_title,
    location: row.location,
    status: (row.status === "Inactive" ? "Inactive" : "Active") as
      | "Active"
      | "Inactive",
    startDate: row.start_date,
    workScheduleId: row.work_schedule_id,
    salaryStructure: salaryByEmployeeId.get(row.id) ?? null,
  }))

  if (user.role === "Admin") {
    return allEmployees
  }

  return allEmployees.filter((emp) =>
    isWithinHrScope(user.hrPermissions, {
      department: emp.department,
      location: emp.location,
    })
  )
}

export async function loadPayrollWorkspaceData(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<PayrollWorkspaceData> {
  const canManagePayroll = hasCapability(user, "payroll:write")
  const canEditCompanyPolicy = user.role === "Admin"

  const [{ policy }, employees, { data: runRows }, { data: recordRows }] =
    await Promise.all([
      loadPayrollPolicy(supabase),
      loadScopedPayrollEmployees(supabase, user),
      supabase
        .from("payroll_runs")
        .select(
          "id, run_code, month_label, period_start, period_end, pay_date, status, working_days, holiday_count, headcount, total_basic, total_allowances, total_overtime, total_attendance_adjustments, total_deductions, total_gross, total_net, notes, policy_snapshot, approved_by, approved_at, paid_at"
        )
        .order("period_start", { ascending: false })
        .limit(24),
      supabase
        .from("payroll_records")
        .select(
          "id, payroll_run_id, employee_id, salary_structure_id, employee_code_snapshot, full_name_snapshot, department_snapshot, job_title_snapshot, employee_status_snapshot, bank_name, bank_account_masked, payment_method, basic_salary, allowances, allowances_total, present_days, paid_leave_days, holiday_days_excluded, unpaid_absence_days, late_arrivals, overtime_hours, overtime_amount, attendance_adjustment_amount, attendance_adjustment_note, deductions, deductions_total, epf_employee_amount, epf_employer_amount, etf_employer_amount, gross_salary, net_salary, payslip_status, issued_at"
        )
        .order("employee_code_snapshot", { ascending: true }),
    ])

  const scopedEmployeeIds = new Set(employees.map((e) => e.id))
  const mappedRuns = ((runRows ?? []) as PayrollRunDbRow[]).map(mapPayrollRun)
  const mappedRecords = ((recordRows ?? []) as PayrollRecordDbRow[])
    .filter((r) => user.role === "Admin" || scopedEmployeeIds.has(r.employee_id))
    .map(mapPayrollRecord)

  return {
    actorRole: user.role === "Admin" ? "Admin" : "HR Manager",
    canEditCompanyPolicy,
    canManagePayroll,
    policy,
    runs: mappedRuns,
    records: mappedRecords,
    employees,
  }
}

export async function loadCalculationDependencies(
  supabase: SupabaseClient,
  user: AuthenticatedUser,
  periodStart: string,
  periodEnd: string
) {
  const [
    { policy },
    employees,
    schedulesResult,
    holidaysResult,
    { data: leavePolicyRows },
    { data: leaveRequestRows },
    { data: attendanceRows },
  ] = await Promise.all([
    loadPayrollPolicy(supabase),
    loadScopedPayrollEmployees(supabase, user),
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
    supabase.from("leave_policies").select("leave_type, is_paid"),
    supabase
      .from("leave_requests")
      .select("id, employee_id, leave_type, start_date, end_date")
      .eq("status", "Approved")
      .lte("start_date", periodEnd)
      .gte("end_date", periodStart),
    supabase
      .from("attendance_records")
      .select("id, employee_id, attendance_date, status, work_minutes, note")
      .gte("attendance_date", periodStart)
      .lte("attendance_date", periodEnd),
  ])

  const schedules = schedulesResult.schedules
  const holidays = holidaysResult.holidays

  const leavePolicies: LeavePolicyInfo[] = (leavePolicyRows ?? []).map((row) => ({
    leaveType: String(row.leave_type),
    isPaid: Boolean(row.is_paid),
  }))

  const approvedLeaves: ApprovedLeaveSpan[] = (leaveRequestRows ?? []).map(
    (row) => ({
      id: String(row.id),
      employeeId: String(row.employee_id),
      leaveType: String(row.leave_type) as ApprovedLeaveSpan["leaveType"],
      startDate: String(row.start_date),
      endDate: String(row.end_date),
    })
  )

  const empMap = new Map(employees.map((e) => [e.id, e]))
  const attendanceRecords: AttendanceRecordItem[] = (attendanceRows ?? [])
    .filter((row) => empMap.has(String(row.employee_id)))
    .map((row) => {
      const emp = empMap.get(String(row.employee_id))!
      return {
        id: String(row.id),
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.name,
        role: emp.role,
        department: emp.department,
        location: emp.location,
        date: String(row.attendance_date),
        checkIn: "—",
        checkOut: "—",
        checkInAt: null,
        checkOutAt: null,
        workHours: "—",
        workMinutes:
          typeof row.work_minutes === "number" ? row.work_minutes : null,
        method: "—",
        status: String(row.status) as AttendanceRecordItem["status"],
        isHolidayExcluded: false,
        note: typeof row.note === "string" ? row.note : undefined,
      }
    })

  return {
    policy,
    employees,
    schedules,
    holidays,
    leavePolicies,
    approvedLeaves,
    attendanceRecords,
  }
}
