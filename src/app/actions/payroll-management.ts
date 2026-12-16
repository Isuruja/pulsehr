"use server"

import { revalidatePath } from "next/cache"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { hasCapability, isWithinHrScope } from "@/lib/auth/permissions"
import { requireApiAuth, requireCapability } from "@/lib/auth/server"
import { getColomboTodayIso } from "@/lib/holidays/queries"
import {
  calculateMonthlyPayroll,
  normalizePayrollPolicy,
  round2,
} from "@/lib/payroll/calculations"
import { loadCalculationDependencies } from "@/lib/payroll/queries"
import type {
  PaymentMethod,
  PayrollLineItem,
  PayrollPolicy,
} from "@/lib/payroll/types"

function revalidatePayrollRoutes() {
  revalidatePath("/payroll")
  revalidatePath("/reports")
  revalidatePath("/settings")
  revalidatePath("/")
}

function getMonthBounds(year: number, month: number) {
  const mm = String(month).padStart(2, "0")
  const periodStart = `${year}-${mm}-01`
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const periodEnd = `${year}-${mm}-${String(lastDay).padStart(2, "0")}`
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)))
  const runCode = `RUN-${year}-${mm}`
  return { periodStart, periodEnd, monthLabel, runCode, lastDay }
}

function previousDayIso(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d - 1))
  return dt.toISOString().slice(0, 10)
}

export async function savePayrollPolicyAction(
  input: Partial<PayrollPolicy>
): Promise<ActionResult<{ policy: PayrollPolicy }>> {
  try {
    const { user, supabase } = await requireCapability("settings:company")
    const normalized = normalizePayrollPolicy(input)

    const { data: settingsRow, error: fetchError } = await supabase
      .from("company_settings")
      .select("id")
      .limit(1)
      .maybeSingle<{ id: string }>()

    if (fetchError || !settingsRow) {
      return {
        ok: false,
        error: "Company settings record not found.",
        status: 400,
      }
    }

    const { error } = await supabase
      .from("company_settings")
      .update({
        payroll_policy: normalized,
        currency: normalized.currency,
        updated_by: user.id,
      })
      .eq("id", settingsRow.id)

    if (error) {
      return { ok: false, error: error.message, status: 400 }
    }

    revalidatePayrollRoutes()
    return { ok: true, data: { policy: normalized } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function upsertEmployeeSalaryStructureAction(input: {
  employeeId: string
  basicSalary: number
  allowances: PayrollLineItem[]
  fixedDeductions: PayrollLineItem[]
  bankName?: string | null
  bankAccountMasked?: string | null
  paymentMethod: PaymentMethod
  epfApplicable: boolean
  etfApplicable: boolean
  effectiveFrom: string
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    if (!hasCapability(user, "payroll:write")) {
      return {
        ok: false,
        error: "You do not have permission to manage salary structures.",
        status: 403,
      }
    }

    const { data: empRow, error: empError } = await supabase
      .from("employees")
      .select("id, department, location")
      .eq("id", input.employeeId)
      .maybeSingle<{ id: string; department: string; location: string }>()

    if (empError || !empRow) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    if (
      user.role === "HR Manager" &&
      !isWithinHrScope(user.hrPermissions, {
        department: empRow.department,
        location: empRow.location,
      })
    ) {
      return {
        ok: false,
        error: "Employee is outside your assigned HR scope.",
        status: 403,
      }
    }

    const basicSalary = round2(Number(input.basicSalary))
    if (!Number.isFinite(basicSalary) || basicSalary < 0) {
      return {
        ok: false,
        error: "Basic salary must be a non-negative number.",
        status: 400,
      }
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveFrom)) {
      return {
        ok: false,
        error: "Effective from date must be in YYYY-MM-DD format.",
        status: 400,
      }
    }

    const allowances = (input.allowances ?? [])
      .map((a) => ({
        label: String(a.label ?? "").trim(),
        amount: round2(Number(a.amount) || 0),
      }))
      .filter((a) => a.label.length > 0 && a.amount >= 0)

    const fixedDeductions = (input.fixedDeductions ?? [])
      .map((d) => ({
        label: String(d.label ?? "").trim(),
        amount: round2(Number(d.amount) || 0),
      }))
      .filter((d) => d.label.length > 0 && d.amount >= 0)

    const paymentMethod: PaymentMethod =
      input.paymentMethod === "Cheque" ? "Cheque" : "Bank Transfer"

    const { data: existingActive } = await supabase
      .from("employee_salary_structures")
      .select("id, effective_from")
      .eq("employee_id", input.employeeId)
      .eq("status", "Active")
      .is("effective_to", null)
      .maybeSingle<{ id: string; effective_from: string }>()

    const payload = {
      employee_id: input.employeeId,
      currency: "LKR",
      basic_salary: basicSalary,
      allowances,
      fixed_deductions: fixedDeductions,
      bank_name: input.bankName?.trim() || null,
      bank_account_masked: input.bankAccountMasked?.trim() || null,
      payment_method: paymentMethod,
      epf_applicable: Boolean(input.epfApplicable),
      etf_applicable: Boolean(input.etfApplicable),
      effective_from: input.effectiveFrom,
      effective_to: null as string | null,
      status: "Active",
    }

    if (existingActive) {
      if (existingActive.effective_from === input.effectiveFrom) {
        const { error: updateErr } = await supabase
          .from("employee_salary_structures")
          .update(payload)
          .eq("id", existingActive.id)

        if (updateErr) {
          return { ok: false, error: updateErr.message, status: 400 }
        }
        revalidatePayrollRoutes()
        return { ok: true, data: { id: existingActive.id } }
      }

      const prevEnd = previousDayIso(input.effectiveFrom)
      const safePrevEnd =
        prevEnd >= existingActive.effective_from
          ? prevEnd
          : existingActive.effective_from

      const { error: closeErr } = await supabase
        .from("employee_salary_structures")
        .update({
          status: "Inactive",
          effective_to: safePrevEnd,
        })
        .eq("id", existingActive.id)

      if (closeErr) {
        return { ok: false, error: closeErr.message, status: 400 }
      }
    }

    const { data: inserted, error: insertErr } = await supabase
      .from("employee_salary_structures")
      .insert({
        ...payload,
        created_by: user.id,
      })
      .select("id")
      .single<{ id: string }>()

    if (insertErr || !inserted) {
      return {
        ok: false,
        error: insertErr?.message ?? "Failed to save salary structure.",
        status: 400,
      }
    }

    revalidatePayrollRoutes()
    return { ok: true, data: { id: inserted.id } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function createOrRecalculatePayrollRunAction(input: {
  year: number
  month: number
  payDate?: string
  notes?: string
  overtimeHoursByEmployeeId?: Record<string, number>
}): Promise<ActionResult<{ runId: string; headcount: number }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    if (!hasCapability(user, "payroll:write")) {
      return {
        ok: false,
        error: "You do not have permission to run or calculate payroll.",
        status: 403,
      }
    }

    const year = Math.trunc(Number(input.year))
    const month = Math.trunc(Number(input.month))
    if (year < 2020 || year > 2100 || month < 1 || month > 12) {
      return { ok: false, error: "Invalid payroll month or year.", status: 400 }
    }

    const { periodStart, periodEnd, monthLabel, runCode, lastDay } =
      getMonthBounds(year, month)

    const { data: existingRun } = await supabase
      .from("payroll_runs")
      .select("id, status")
      .eq("run_code", runCode)
      .maybeSingle<{ id: string; status: string }>()

    if (existingRun && existingRun.status !== "Draft") {
      return {
        ok: false,
        error: `Payroll run ${monthLabel} is ${existingRun.status} and protected from silent recalculation.`,
        status: 400,
      }
    }

    const deps = await loadCalculationDependencies(
      supabase,
      user,
      periodStart,
      periodEnd
    )

    const defaultPayDay = Math.min(deps.policy.payDayOfMonth, lastDay)
    const payDate =
      input.payDate && /^\d{4}-\d{2}-\d{2}$/.test(input.payDate)
        ? input.payDate
        : `${year}-${String(month).padStart(2, "0")}-${String(defaultPayDay).padStart(2, "0")}`

    const computed = calculateMonthlyPayroll({
      periodStart,
      periodEnd,
      todayIso: getColomboTodayIso(),
      policy: deps.policy,
      employees: deps.employees,
      schedules: deps.schedules,
      holidays: deps.holidays,
      approvedLeaves: deps.approvedLeaves,
      leavePolicies: deps.leavePolicies,
      attendanceRecords: deps.attendanceRecords,
      overtimeHoursByEmployeeId: input.overtimeHoursByEmployeeId,
    })

    if (computed.headcount === 0) {
      return {
        ok: false,
        error:
          "No active employees with configured salary structures found for this period.",
        status: 400,
      }
    }

    const runPayload = {
      run_code: runCode,
      month_label: monthLabel,
      period_start: periodStart,
      period_end: periodEnd,
      pay_date: payDate,
      status: "Draft",
      working_days: computed.workingDays,
      holiday_count: computed.holidayCount,
      headcount: computed.headcount,
      total_basic: computed.totalBasic,
      total_allowances: computed.totalAllowances,
      total_overtime: computed.totalOvertime,
      total_attendance_adjustments: computed.totalAttendanceAdjustments,
      total_deductions: computed.totalDeductions,
      total_gross: computed.totalGross,
      total_net: computed.totalNet,
      notes:
        input.notes?.trim() ||
        `Calculated from attendance, approved leave, ${computed.holidayCount} excluded holidays${deps.policy.overtimeEnabled ? ", and overtime" : ""}.`,
      policy_snapshot: deps.policy,
    }

    let runId: string
    if (existingRun) {
      const { error: updateRunErr } = await supabase
        .from("payroll_runs")
        .update(runPayload)
        .eq("id", existingRun.id)

      if (updateRunErr) {
        return { ok: false, error: updateRunErr.message, status: 400 }
      }
      runId = existingRun.id

      const computedEmployeeIds = computed.records.map((r) => r.employeeId)
      const { error: deleteErr } = await supabase
        .from("payroll_records")
        .delete()
        .eq("payroll_run_id", runId)
        .in("employee_id", computedEmployeeIds)

      if (deleteErr) {
        return { ok: false, error: deleteErr.message, status: 400 }
      }
    } else {
      const { data: insertedRun, error: insertRunErr } = await supabase
        .from("payroll_runs")
        .insert({
          ...runPayload,
          created_by: user.id,
        })
        .select("id")
        .single<{ id: string }>()

      if (insertRunErr || !insertedRun) {
        return {
          ok: false,
          error: insertRunErr?.message ?? "Failed to create payroll run.",
          status: 400,
        }
      }
      runId = insertedRun.id
    }

    const recordRows = computed.records.map((r) => ({
      payroll_run_id: runId,
      employee_id: r.employeeId,
      salary_structure_id: r.salaryStructureId,
      employee_code_snapshot: r.employeeCode,
      full_name_snapshot: r.fullName,
      department_snapshot: r.department,
      job_title_snapshot: r.jobTitle,
      employee_status_snapshot: r.employeeStatus,
      bank_name: r.bankName,
      bank_account_masked: r.bankAccountMasked,
      payment_method: r.paymentMethod,
      basic_salary: r.basicSalary,
      allowances: r.allowances,
      allowances_total: r.allowancesTotal,
      present_days: r.presentDays,
      paid_leave_days: r.paidLeaveDays,
      holiday_days_excluded: r.holidayDaysExcluded,
      unpaid_absence_days: r.unpaidAbsenceDays,
      late_arrivals: r.lateArrivals,
      overtime_hours: r.overtimeHours,
      overtime_amount: r.overtimeAmount,
      attendance_adjustment_amount: r.attendanceAdjustmentAmount,
      attendance_adjustment_note: r.attendanceAdjustmentNote,
      deductions: r.deductions,
      deductions_total: r.deductionsTotal,
      epf_employee_amount: r.epfEmployeeAmount,
      epf_employer_amount: r.epfEmployerAmount,
      etf_employer_amount: r.etfEmployerAmount,
      gross_salary: r.grossSalary,
      net_salary: r.netSalary,
      payslip_status: "Draft",
    }))

    const { error: insertRecordsErr } = await supabase
      .from("payroll_records")
      .insert(recordRows)

    if (insertRecordsErr) {
      return { ok: false, error: insertRecordsErr.message, status: 400 }
    }

    revalidatePayrollRoutes()
    return { ok: true, data: { runId, headcount: computed.headcount } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function approvePayrollRunAction(
  runId: string
): Promise<ActionResult<{ runId: string }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    if (!hasCapability(user, "payroll:write")) {
      return {
        ok: false,
        error: "You do not have permission to approve payroll runs.",
        status: 403,
      }
    }

    const { data: run, error: fetchErr } = await supabase
      .from("payroll_runs")
      .select("id, status, month_label")
      .eq("id", runId)
      .maybeSingle<{ id: string; status: string; month_label: string }>()

    if (fetchErr || !run) {
      return { ok: false, error: "Payroll run not found.", status: 400 }
    }

    if (run.status !== "Draft") {
      return {
        ok: false,
        error: `Payroll run ${run.month_label} is already ${run.status} and locked.`,
        status: 400,
      }
    }

    const nowIso = new Date().toISOString()

    const { error: updateRunErr } = await supabase
      .from("payroll_runs")
      .update({
        status: "Approved",
        approved_by: user.id,
        approved_at: nowIso,
      })
      .eq("id", runId)

    if (updateRunErr) {
      return { ok: false, error: updateRunErr.message, status: 400 }
    }

    const { error: issueErr } = await supabase
      .from("payroll_records")
      .update({
        payslip_status: "Issued",
        issued_at: nowIso,
      })
      .eq("payroll_run_id", runId)
      .neq("payslip_status", "Issued")

    if (issueErr) {
      return { ok: false, error: issueErr.message, status: 400 }
    }

    revalidatePayrollRoutes()
    return { ok: true, data: { runId } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function markPayrollRunPaidAction(
  runId: string
): Promise<ActionResult<{ runId: string }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    if (!hasCapability(user, "payroll:write")) {
      return {
        ok: false,
        error: "You do not have permission to mark payroll runs as paid.",
        status: 403,
      }
    }

    const { data: run, error: fetchErr } = await supabase
      .from("payroll_runs")
      .select("id, status, month_label")
      .eq("id", runId)
      .maybeSingle<{ id: string; status: string; month_label: string }>()

    if (fetchErr || !run) {
      return { ok: false, error: "Payroll run not found.", status: 400 }
    }

    if (run.status === "Draft") {
      return {
        ok: false,
        error: "Approve and lock the payroll run before marking it as paid.",
        status: 400,
      }
    }

    if (run.status === "Paid") {
      return {
        ok: false,
        error: `Payroll run ${run.month_label} is already marked as Paid.`,
        status: 400,
      }
    }

    const { error: updateErr } = await supabase
      .from("payroll_runs")
      .update({
        status: "Paid",
        paid_at: new Date().toISOString(),
      })
      .eq("id", runId)

    if (updateErr) {
      return { ok: false, error: updateErr.message, status: 400 }
    }

    revalidatePayrollRoutes()
    return { ok: true, data: { runId } }
  } catch (err) {
    return toActionError(err)
  }
}
