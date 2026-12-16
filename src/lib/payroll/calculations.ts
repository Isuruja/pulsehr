import {
  findApplicableHoliday,
  findApprovedLeave,
  isScheduledWorkDay,
  resolveEmployeeSchedule,
} from "../attendance/evaluation"
import {
  DEFAULT_PAYROLL_POLICY,
  type ComputedEmployeePayroll,
  type ComputedPayrollRun,
  type MonthlyCalculationInput,
  type PayrollLineItem,
  type PayrollPolicy,
  type UnpaidAbsenceDeductionMode,
} from "./types"

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatLkr(amount: number, currency = "LKR"): string {
  const abs = Math.abs(amount)
  const formatted = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs)
  return amount < 0 ? `-${currency} ${formatted}` : `${currency} ${formatted}`
}

export function formatLkrCompact(amount: number, currency = "LKR"): string {
  if (Math.abs(amount) >= 1_000_000) {
    return `${currency} ${(amount / 1_000_000).toFixed(2)}M`
  }
  return `${currency} ${Math.round(amount / 1_000)}K`
}

function clampNonNegative(value: unknown, fallback: number): number {
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return fallback
  return num
}

export function normalizePayrollPolicy(
  raw?: Partial<PayrollPolicy> | Record<string, unknown> | null
): PayrollPolicy {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PAYROLL_POLICY }
  }

  const r = raw as Record<string, unknown>
  const mode = r.unpaidAbsenceDeductionMode
  const validMode: UnpaidAbsenceDeductionMode =
    mode === "prorated_basic" ||
    mode === "prorated_basic_and_allowances" ||
    mode === "none"
      ? mode
      : DEFAULT_PAYROLL_POLICY.unpaidAbsenceDeductionMode

  return {
    payCycle: "Monthly",
    payDayOfMonth: Math.min(
      31,
      Math.max(1, Math.round(clampNonNegative(r.payDayOfMonth, DEFAULT_PAYROLL_POLICY.payDayOfMonth)))
    ),
    currency:
      typeof r.currency === "string" && r.currency.trim().length === 3
        ? r.currency.trim().toUpperCase()
        : DEFAULT_PAYROLL_POLICY.currency,
    epfEmployeeRate: clampNonNegative(
      r.epfEmployeeRate,
      DEFAULT_PAYROLL_POLICY.epfEmployeeRate
    ),
    epfEmployerRate: clampNonNegative(
      r.epfEmployerRate,
      DEFAULT_PAYROLL_POLICY.epfEmployerRate
    ),
    etfEmployerRate: clampNonNegative(
      r.etfEmployerRate,
      DEFAULT_PAYROLL_POLICY.etfEmployerRate
    ),
    epfIncludeAllowances:
      typeof r.epfIncludeAllowances === "boolean"
        ? r.epfIncludeAllowances
        : DEFAULT_PAYROLL_POLICY.epfIncludeAllowances,
    autoDeductNoPayLeave:
      typeof r.autoDeductNoPayLeave === "boolean"
        ? r.autoDeductNoPayLeave
        : DEFAULT_PAYROLL_POLICY.autoDeductNoPayLeave,
    includeAttendanceAdjustments:
      typeof r.includeAttendanceAdjustments === "boolean"
        ? r.includeAttendanceAdjustments
        : DEFAULT_PAYROLL_POLICY.includeAttendanceAdjustments,
    unpaidAbsenceDeductionMode: validMode,
    lateDeductionEnabled:
      typeof r.lateDeductionEnabled === "boolean"
        ? r.lateDeductionEnabled
        : DEFAULT_PAYROLL_POLICY.lateDeductionEnabled,
    lateThresholdCount: Math.round(
      clampNonNegative(
        r.lateThresholdCount,
        DEFAULT_PAYROLL_POLICY.lateThresholdCount
      )
    ),
    latePenaltyAmount: clampNonNegative(
      r.latePenaltyAmount,
      DEFAULT_PAYROLL_POLICY.latePenaltyAmount
    ),
    overtimeEnabled:
      typeof r.overtimeEnabled === "boolean"
        ? r.overtimeEnabled
        : DEFAULT_PAYROLL_POLICY.overtimeEnabled,
    overtimeRateMultiplier: Math.max(
      1,
      clampNonNegative(
        r.overtimeRateMultiplier,
        DEFAULT_PAYROLL_POLICY.overtimeRateMultiplier
      )
    ),
    standardDailyHours: Math.max(
      1,
      clampNonNegative(
        r.standardDailyHours,
        DEFAULT_PAYROLL_POLICY.standardDailyHours
      )
    ),
    retainHistoryOnDeactivation:
      typeof r.retainHistoryOnDeactivation === "boolean"
        ? r.retainHistoryOnDeactivation
        : DEFAULT_PAYROLL_POLICY.retainHistoryOnDeactivation,
  }
}

export function enumerateDatesInRange(
  startIso: string,
  endIso: string
): string[] {
  if (!startIso || !endIso || endIso < startIso) return []

  const [sy, sm, sd] = startIso.split("-").map(Number)
  const [ey, em, ed] = endIso.split("-").map(Number)
  const cursor = new Date(Date.UTC(sy, sm - 1, sd))
  const end = new Date(Date.UTC(ey, em - 1, ed))
  const dates: string[] = []

  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return dates
}

export function calculateMonthlyPayroll(
  input: MonthlyCalculationInput
): ComputedPayrollRun {
  const policy = normalizePayrollPolicy(input.policy)
  const dates = enumerateDatesInRange(input.periodStart, input.periodEnd)

  const leavePaidMap = new Map<string, boolean>()
  for (const lp of input.leavePolicies) {
    leavePaidMap.set(lp.leaveType, lp.isPaid)
  }

  const attendanceByEmployeeDate = new Map<
    string,
    (typeof input.attendanceRecords)[number]
  >()
  for (const rec of input.attendanceRecords) {
    if (rec.date >= input.periodStart && rec.date <= input.periodEnd) {
      attendanceByEmployeeDate.set(`${rec.employeeId}:${rec.date}`, rec)
    }
  }

  // Period-level working days & holiday count based on default/first active schedule
  const defaultSchedule =
    input.schedules.find((s) => s.status === "Active" && s.isDefault) ??
    input.schedules.find((s) => s.status === "Active") ??
    null

  let runWorkingDays = 0
  let runHolidayCount = 0
  for (const dateIso of dates) {
    const hol = findApplicableHoliday(dateIso, "All Staff", input.holidays)
    if (hol) {
      runHolidayCount += 1
      continue
    }
    if (isScheduledWorkDay(dateIso, defaultSchedule)) {
      runWorkingDays += 1
    }
  }

  const eligibleEmployees = input.employees.filter(
    (emp) =>
      emp.status === "Active" &&
      emp.startDate <= input.periodEnd &&
      emp.salaryStructure !== null
  )

  const records: ComputedEmployeePayroll[] = []

  for (const emp of eligibleEmployees) {
    const structure = emp.salaryStructure!
    const schedule = resolveEmployeeSchedule(emp, input.schedules)

    let employeeWorkingDays = 0
    let presentDays = 0
    let paidLeaveDays = 0
    let holidayDaysExcluded = 0
    let unpaidAbsenceDays = 0
    let lateArrivals = 0
    let derivedOvertimeMinutes = 0

    for (const dateIso of dates) {
      const applicableHoliday = findApplicableHoliday(
        dateIso,
        emp.location,
        input.holidays
      )
      if (applicableHoliday) {
        holidayDaysExcluded += 1
        continue
      }

      if (!isScheduledWorkDay(dateIso, schedule)) {
        continue
      }

      if (dateIso < emp.startDate) {
        continue
      }

      employeeWorkingDays += 1

      const att = attendanceByEmployeeDate.get(`${emp.id}:${dateIso}`)
      const approvedLeave = findApprovedLeave(
        emp.id,
        dateIso,
        input.approvedLeaves
      )

      if (att) {
        if (att.status === "Present") {
          presentDays += 1
        } else if (att.status === "Late") {
          presentDays += 1
          lateArrivals += 1
        } else if (att.status === "On Leave") {
          const leaveType = approvedLeave?.leaveType ?? att.note ?? "Annual Leave"
          const isPaid =
            leavePaidMap.get(leaveType) ?? leaveType !== "No-Pay Leave"
          if (isPaid) {
            paidLeaveDays += 1
          } else if (policy.autoDeductNoPayLeave) {
            unpaidAbsenceDays += 1
          }
        } else if (att.status === "Absent") {
          if (approvedLeave) {
            const isPaid =
              leavePaidMap.get(approvedLeave.leaveType) ??
              approvedLeave.leaveType !== "No-Pay Leave"
            if (isPaid) {
              paidLeaveDays += 1
            } else if (policy.autoDeductNoPayLeave) {
              unpaidAbsenceDays += 1
            }
          } else {
            unpaidAbsenceDays += 1
          }
        }

        if (
          policy.overtimeEnabled &&
          typeof att.workMinutes === "number" &&
          att.workMinutes > policy.standardDailyHours * 60
        ) {
          derivedOvertimeMinutes +=
            att.workMinutes - policy.standardDailyHours * 60
        }
      } else if (approvedLeave) {
        const isPaid =
          leavePaidMap.get(approvedLeave.leaveType) ??
          approvedLeave.leaveType !== "No-Pay Leave"
        if (isPaid) {
          paidLeaveDays += 1
        } else if (policy.autoDeductNoPayLeave) {
          unpaidAbsenceDays += 1
        }
      } else if (dateIso <= input.todayIso) {
        unpaidAbsenceDays += 1
      }
    }

    const basicSalary = round2(structure.basicSalary)
    const allowances: PayrollLineItem[] = structure.allowances.map((a) => ({
      label: a.label,
      amount: round2(a.amount),
    }))
    const allowancesTotal = round2(
      allowances.reduce((sum, a) => sum + a.amount, 0)
    )

    // Attendance & unpaid absence adjustments
    let absenceDeduction = 0
    if (
      policy.includeAttendanceAdjustments &&
      unpaidAbsenceDays > 0 &&
      employeeWorkingDays > 0 &&
      policy.unpaidAbsenceDeductionMode !== "none"
    ) {
      const prorateBase =
        policy.unpaidAbsenceDeductionMode === "prorated_basic_and_allowances"
          ? basicSalary + allowancesTotal
          : basicSalary
      absenceDeduction = -round2(
        (prorateBase / employeeWorkingDays) * unpaidAbsenceDays
      )
    }

    let latePenalty = 0
    if (
      policy.includeAttendanceAdjustments &&
      policy.lateDeductionEnabled &&
      policy.latePenaltyAmount > 0 &&
      lateArrivals > policy.lateThresholdCount
    ) {
      const excessLates = lateArrivals - policy.lateThresholdCount
      latePenalty = -round2(excessLates * policy.latePenaltyAmount)
    }

    const attendanceAdjustmentAmount = round2(absenceDeduction + latePenalty)

    // Optional overtime
    let overtimeHours = 0
    let overtimeAmount = 0
    if (policy.overtimeEnabled) {
      const overrideHours = input.overtimeHoursByEmployeeId?.[emp.id]
      overtimeHours =
        typeof overrideHours === "number" && Number.isFinite(overrideHours) && overrideHours >= 0
          ? round2(overrideHours)
          : round2(derivedOvertimeMinutes / 60)

      if (overtimeHours > 0 && employeeWorkingDays > 0) {
        const hourlyRate =
          basicSalary / (employeeWorkingDays * policy.standardDailyHours)
        overtimeAmount = round2(
          overtimeHours * hourlyRate * policy.overtimeRateMultiplier
        )
      }
    }

    const grossSalary = Math.max(
      0,
      round2(
        basicSalary +
          allowancesTotal +
          overtimeAmount +
          attendanceAdjustmentAmount
      )
    )

    const epfBase = policy.epfIncludeAllowances
      ? Math.max(0, basicSalary + allowancesTotal + attendanceAdjustmentAmount)
      : Math.max(0, basicSalary + attendanceAdjustmentAmount)

    const epfEmployeeAmount = structure.epfApplicable
      ? round2(epfBase * (policy.epfEmployeeRate / 100))
      : 0
    const epfEmployerAmount = structure.epfApplicable
      ? round2(epfBase * (policy.epfEmployerRate / 100))
      : 0
    const etfEmployerAmount = structure.etfApplicable
      ? round2(epfBase * (policy.etfEmployerRate / 100))
      : 0

    const deductions: PayrollLineItem[] = []
    if (epfEmployeeAmount > 0) {
      deductions.push({
        label: `EPF (Employee ${policy.epfEmployeeRate}%)`,
        amount: epfEmployeeAmount,
      })
    }
    for (const d of structure.fixedDeductions) {
      if (d.amount > 0) {
        deductions.push({
          label: d.label,
          amount: round2(d.amount),
        })
      }
    }

    const deductionsTotal = round2(
      deductions.reduce((sum, d) => sum + d.amount, 0)
    )
    const netSalary = Math.max(0, round2(grossSalary - deductionsTotal))

    const noteParts: string[] = []
    noteParts.push(`${presentDays}d present`)
    if (paidLeaveDays > 0) noteParts.push(`${paidLeaveDays}d paid leave`)
    if (holidayDaysExcluded > 0)
      noteParts.push(`${holidayDaysExcluded}d SL holidays excluded`)
    if (unpaidAbsenceDays > 0)
      noteParts.push(`${unpaidAbsenceDays}d unpaid absence`)
    if (lateArrivals > 0) noteParts.push(`${lateArrivals} late`)
    if (overtimeHours > 0) noteParts.push(`${overtimeHours}h OT`)

    records.push({
      employeeId: emp.id,
      salaryStructureId: structure.id,
      employeeCode: emp.employeeCode,
      fullName: emp.name,
      department: emp.department,
      jobTitle: emp.jobTitle,
      employeeStatus: emp.status,
      bankName: structure.bankName,
      bankAccountMasked: structure.bankAccountMasked,
      paymentMethod: structure.paymentMethod,
      basicSalary,
      allowances,
      allowancesTotal,
      presentDays,
      paidLeaveDays,
      holidayDaysExcluded,
      unpaidAbsenceDays,
      lateArrivals,
      overtimeHours,
      overtimeAmount,
      attendanceAdjustmentAmount,
      attendanceAdjustmentNote: noteParts.join(" · "),
      deductions,
      deductionsTotal,
      epfEmployeeAmount,
      epfEmployerAmount,
      etfEmployerAmount,
      grossSalary,
      netSalary,
    })
  }

  return {
    workingDays: runWorkingDays,
    holidayCount: runHolidayCount,
    headcount: records.length,
    totalBasic: round2(records.reduce((s, r) => s + r.basicSalary, 0)),
    totalAllowances: round2(records.reduce((s, r) => s + r.allowancesTotal, 0)),
    totalOvertime: round2(records.reduce((s, r) => s + r.overtimeAmount, 0)),
    totalAttendanceAdjustments: round2(
      records.reduce((s, r) => s + r.attendanceAdjustmentAmount, 0)
    ),
    totalDeductions: round2(records.reduce((s, r) => s + r.deductionsTotal, 0)),
    totalGross: round2(records.reduce((s, r) => s + r.grossSalary, 0)),
    totalNet: round2(records.reduce((s, r) => s + r.netSalary, 0)),
    records,
  }
}
