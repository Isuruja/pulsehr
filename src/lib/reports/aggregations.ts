import {
  findApplicableHoliday,
  findApprovedLeave,
  isScheduledWorkDay,
  resolveEmployeeSchedule,
} from "../attendance/evaluation"
import type { ApprovedLeaveSpan, WorkSchedule } from "../attendance/types"
import type { Holiday } from "../mock-holidays"
import { formatLkr } from "../mock-payroll"
import type {
  AttendanceReportRow,
  DepartmentHeadcountPoint,
  EmployeeReportRow,
  LeaveReportRow,
  MonthlyStatRecord,
  PayrollReportRow,
  ReportCategory,
  ReportsDatePresetOption,
} from "./types"

export interface ReportEmployeeInput {
  id: string
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  employmentType: string
  status: "Active" | "Inactive"
  startDate: string
  deactivatedAt: string | null
  location: string
  workScheduleId: string | null
}

export interface ReportAttendanceInput {
  id: string
  employeeId: string
  attendanceDate: string // YYYY-MM-DD
  checkInAt: string | null
  workMinutes: number | null
  status: "Present" | "Late" | "On Leave" | "Absent"
  isHolidayExcluded: boolean
}

export interface ReportLeaveInput {
  id: string
  employeeId: string
  leaveType: string
  startDate: string
  endDate: string
  status: "Pending" | "Approved" | "Rejected" | "Cancelled"
}

export interface ReportPayrollRunInput {
  id: string
  monthLabel: string
  periodStart: string
  periodEnd: string
  status: "Paid" | "Approved" | "Draft"
}

export interface ReportPayrollRecordInput {
  id: string
  payrollRunId: string
  employeeId: string
  employeeCode: string
  fullName: string
  department: string
  basicSalary: number
  allowancesTotal: number
  attendanceAdjustmentAmount: number
  deductionsTotal: number
  grossSalary: number
  netSalary: number
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

export function isValidMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split("-")
  const year = Number(yearStr)
  const monthIndex = Number(monthStr) - 1
  const date = new Date(Date.UTC(year, monthIndex + deltaMonths, 1))
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, "0")
  return `${y}-${m}`
}

export function enumerateMonthKeys(fromMonth: string, toMonth: string): string[] {
  if (!isValidMonthKey(fromMonth) || !isValidMonthKey(toMonth) || fromMonth > toMonth) {
    return []
  }
  const result: string[] = []
  let cursor = fromMonth
  let guard = 0
  while (cursor <= toMonth && guard < 36) {
    result.push(cursor)
    cursor = shiftMonthKey(cursor, 1)
    guard += 1
  }
  return result
}

export function getMonthDateBounds(monthKey: string): { start: string; end: string } {
  const [yearStr, monthStr] = monthKey.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(lastDay).padStart(2, "0")}`,
  }
}

export function enumerateMonthDates(monthKey: string): string[] {
  const [yearStr, monthStr] = monthKey.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const dates: string[] = []
  for (let day = 1; day <= lastDay; day += 1) {
    dates.push(`${monthKey}-${String(day).padStart(2, "0")}`)
  }
  return dates
}

export function formatMonthLabels(monthKey: string): {
  monthLabel: string
  shortMonth: string
  shortWithYear: string
} {
  const [yearStr, monthStr] = monthKey.split("-")
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1))
  const short = SHORT_MONTH_NAMES[monthIdx]
  const full = MONTH_NAMES[monthIdx]
  return {
    monthLabel: `${full} ${yearStr}`,
    shortMonth: short,
    shortWithYear: `${short} ${yearStr}`,
  }
}

export function buildDefaultDatePresets(currentMonthKey: string): ReportsDatePresetOption[] {
  const fiveMonthsAgo = shiftMonthKey(currentMonthKey, -5)
  const lastMonth = shiftMonthKey(currentMonthKey, -1)
  const twoMonthsAgo = shiftMonthKey(currentMonthKey, -2)

  const [yearStr, monthStr] = currentMonthKey.split("-")
  const monthNum = Number(monthStr)
  const quarterIndex = Math.floor((monthNum - 1) / 3)
  const qStartMonth = String(quarterIndex * 3 + 1).padStart(2, "0")
  const qEndMonth = String(quarterIndex * 3 + 3).padStart(2, "0")
  const qNumber = quarterIndex + 1

  const curLabels = formatMonthLabels(currentMonthKey)
  const lastLabels = formatMonthLabels(lastMonth)
  const twoAgoLabels = formatMonthLabels(twoMonthsAgo)

  return [
    {
      id: "6m",
      label: "Last 6 Months",
      from: fiveMonthsAgo,
      to: currentMonthKey,
    },
    {
      id: "quarter",
      label: `Q${qNumber} ${yearStr}`,
      from: `${yearStr}-${qStartMonth}`,
      to: `${yearStr}-${qEndMonth}`,
    },
    {
      id: "current_month",
      label: curLabels.shortWithYear,
      from: currentMonthKey,
      to: currentMonthKey,
    },
    {
      id: "last_month",
      label: lastLabels.shortWithYear,
      from: lastMonth,
      to: lastMonth,
    },
    {
      id: "two_months_ago",
      label: twoAgoLabels.shortWithYear,
      from: twoMonthsAgo,
      to: twoMonthsAgo,
    },
  ]
}

function getColomboCheckInMinutes(isoTimestamp: string): number | null {
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date)
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0")
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0")
  return (hour % 24) * 60 + minute
}

function formatMinutesAsTime(totalMinutes: number | null): string {
  if (totalMinutes === null || !Number.isFinite(totalMinutes)) return "—"
  const rounded = Math.round(totalMinutes)
  const hh24 = Math.floor(rounded / 60) % 24
  const mm = rounded % 60
  const period = hh24 >= 12 ? "PM" : "AM"
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12
  return `${String(hh12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${period}`
}

function isEmployeeEmployedOnDate(emp: ReportEmployeeInput, dateIso: string): boolean {
  if (emp.startDate && dateIso < emp.startDate) {
    return false
  }
  if (emp.status === "Inactive" && emp.deactivatedAt) {
    const deactivatedDate = emp.deactivatedAt.slice(0, 10)
    if (dateIso > deactivatedDate) {
      return false
    }
  }
  return true
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10
}

export function buildAttendanceReportRows(params: {
  monthKeys: string[]
  todayIso: string
  employees: ReportEmployeeInput[]
  attendanceRecords: ReportAttendanceInput[]
  approvedLeaves: ApprovedLeaveSpan[]
  holidays: Holiday[]
  schedules: WorkSchedule[]
}): AttendanceReportRow[] {
  const {
    monthKeys,
    todayIso,
    employees,
    attendanceRecords,
    approvedLeaves,
    holidays,
    schedules,
  } = params

  const recordByEmpDate = new Map<string, ReportAttendanceInput>()
  for (const rec of attendanceRecords) {
    recordByEmpDate.set(`${rec.employeeId}::${rec.attendanceDate}`, rec)
  }

  const rows: AttendanceReportRow[] = []

  for (const monthKey of monthKeys) {
    const dates = enumerateMonthDates(monthKey).filter((d) => d <= todayIso)

    for (const emp of employees) {
      const monthEnd = `${monthKey}-31`
      if (emp.startDate && emp.startDate > monthEnd) continue
      if (emp.status === "Inactive" && emp.deactivatedAt) {
        const deactivatedDate = emp.deactivatedAt.slice(0, 10)
        if (deactivatedDate < `${monthKey}-01`) continue
      }

      const schedule = resolveEmployeeSchedule(
        { workScheduleId: emp.workScheduleId, location: emp.location },
        schedules
      )

      let workingDays = 0
      let presentDays = 0
      let lateDays = 0
      let absentDays = 0
      let holidaysExcluded = 0
      let checkInMinutesSum = 0
      let checkInCount = 0

      for (const dateIso of dates) {
        if (!isEmployeeEmployedOnDate(emp, dateIso)) continue

        const holiday = findApplicableHoliday(dateIso, emp.location, holidays)
        if (holiday) {
          holidaysExcluded += 1
          continue
        }

        if (!isScheduledWorkDay(dateIso, schedule)) {
          continue
        }

        const record = recordByEmpDate.get(`${emp.id}::${dateIso}`)
        const leave = findApprovedLeave(emp.id, dateIso, approvedLeaves)

        if (record) {
          if (record.status === "Present" || record.status === "Late") {
            workingDays += 1
            presentDays += 1
            if (record.status === "Late") lateDays += 1
            if (record.checkInAt) {
              const mins = getColomboCheckInMinutes(record.checkInAt)
              if (mins !== null) {
                checkInMinutesSum += mins
                checkInCount += 1
              }
            }
          } else if (record.status === "On Leave" || leave) {
            // Approved leave is not counted as unexcused absence
          } else if (record.status === "Absent") {
            workingDays += 1
            absentDays += 1
          }
        } else if (leave) {
          // Approved leave day: excluded from absence
        } else if (dateIso < todayIso) {
          // Past scheduled working day with no record, no holiday, and no approved leave
          workingDays += 1
          absentDays += 1
        }
      }

      const attendanceRate =
        workingDays > 0 ? roundOneDecimal((presentDays / workingDays) * 100) : 0

      rows.push({
        id: `${emp.id}-${monthKey}`,
        monthKey,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        department: emp.department,
        location: emp.location,
        workingDays,
        presentDays,
        lateDays,
        absentDays,
        holidaysExcluded,
        avgCheckIn:
          checkInCount > 0
            ? formatMinutesAsTime(checkInMinutesSum / checkInCount)
            : "—",
        attendanceRate,
      })
    }
  }

  return rows.sort((a, b) => {
    if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey)
    return a.fullName.localeCompare(b.fullName)
  })
}

export function buildLeaveReportRows(params: {
  monthKeys: string[]
  employees: ReportEmployeeInput[]
  leaveRequests: ReportLeaveInput[]
  holidays: Holiday[]
  schedules: WorkSchedule[]
}): LeaveReportRow[] {
  const { monthKeys, employees, leaveRequests, holidays, schedules } = params
  const rows: LeaveReportRow[] = []

  for (const monthKey of monthKeys) {
    const { start: monthStart, end: monthEnd } = getMonthDateBounds(monthKey)
    const dates = enumerateMonthDates(monthKey)

    for (const emp of employees) {
      const empLeaves = leaveRequests.filter(
        (lr) =>
          lr.employeeId === emp.id &&
          lr.endDate >= monthStart &&
          lr.startDate <= monthEnd &&
          (lr.status === "Approved" || lr.status === "Pending")
      )

      if (empLeaves.length === 0) continue

      const schedule = resolveEmployeeSchedule(
        { workScheduleId: emp.workScheduleId, location: emp.location },
        schedules
      )

      let annualUsed = 0
      let casualUsed = 0
      let medicalUsed = 0
      let noPayUsed = 0
      let holidaysExcluded = 0
      let pendingCount = 0

      for (const lr of empLeaves) {
        if (lr.status === "Pending") {
          pendingCount += 1
          continue
        }

        for (const dateIso of dates) {
          if (dateIso < lr.startDate || dateIso > lr.endDate) continue
          if (!isScheduledWorkDay(dateIso, schedule)) continue

          const holiday = findApplicableHoliday(dateIso, emp.location, holidays)
          if (holiday) {
            holidaysExcluded += 1
            continue
          }

          if (lr.leaveType === "Annual Leave") annualUsed += 1
          else if (lr.leaveType === "Casual Leave") casualUsed += 1
          else if (lr.leaveType === "Medical Leave") medicalUsed += 1
          else if (lr.leaveType === "No-Pay Leave") noPayUsed += 1
        }
      }

      const totalLeaveDays = annualUsed + casualUsed + medicalUsed + noPayUsed
      if (totalLeaveDays === 0 && pendingCount === 0 && holidaysExcluded === 0) {
        continue
      }

      rows.push({
        id: `${emp.id}-${monthKey}`,
        monthKey,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        department: emp.department,
        annualUsed,
        casualUsed,
        medicalUsed,
        noPayUsed,
        holidaysExcluded,
        totalLeaveDays,
        pendingCount,
      })
    }
  }

  return rows.sort((a, b) => {
    if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey)
    return a.fullName.localeCompare(b.fullName)
  })
}

export function buildEmployeeReportRows(params: {
  employees: ReportEmployeeInput[]
  attendanceRecords: ReportAttendanceInput[]
  leaveRequests: ReportLeaveInput[]
  payrollRecords: ReportPayrollRecordInput[]
  holidays: Holiday[]
  schedules: WorkSchedule[]
}): EmployeeReportRow[] {
  const {
    employees,
    attendanceRecords,
    leaveRequests,
    payrollRecords,
    holidays,
    schedules,
  } = params

  const attendanceCountByEmp = new Map<string, number>()
  for (const rec of attendanceRecords) {
    if (rec.status === "Present" || rec.status === "Late") {
      attendanceCountByEmp.set(
        rec.employeeId,
        (attendanceCountByEmp.get(rec.employeeId) ?? 0) + 1
      )
    }
  }

  const payrollCountByEmp = new Map<string, number>()
  for (const pr of payrollRecords) {
    payrollCountByEmp.set(
      pr.employeeId,
      (payrollCountByEmp.get(pr.employeeId) ?? 0) + 1
    )
  }

  const leaveDaysByEmp = new Map<string, number>()
  for (const emp of employees) {
    const schedule = resolveEmployeeSchedule(
      { workScheduleId: emp.workScheduleId, location: emp.location },
      schedules
    )
    const approved = leaveRequests.filter(
      (lr) => lr.employeeId === emp.id && lr.status === "Approved"
    )
    let days = 0
    for (const lr of approved) {
      const start = new Date(`${lr.startDate}T00:00:00Z`)
      const end = new Date(`${lr.endDate}T00:00:00Z`)
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue
      const cursor = new Date(start)
      let guard = 0
      while (cursor <= end && guard < 366) {
        const iso = cursor.toISOString().slice(0, 10)
        if (
          isScheduledWorkDay(iso, schedule) &&
          !findApplicableHoliday(iso, emp.location, holidays)
        ) {
          days += 1
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1)
        guard += 1
      }
    }
    leaveDaysByEmp.set(emp.id, days)
  }

  return employees
    .map((emp) => ({
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      department: emp.department,
      jobTitle: emp.jobTitle,
      employmentType: emp.employmentType,
      status: emp.status,
      startDate: emp.startDate,
      location: emp.location,
      attendanceDays: attendanceCountByEmp.get(emp.id) ?? 0,
      leaveTakenDays: leaveDaysByEmp.get(emp.id) ?? 0,
      payrollRuns: payrollCountByEmp.get(emp.id) ?? 0,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
}

export function buildPayrollReportRows(params: {
  monthKeys: string[]
  payrollRuns: ReportPayrollRunInput[]
  payrollRecords: ReportPayrollRecordInput[]
}): PayrollReportRow[] {
  const { monthKeys, payrollRuns, payrollRecords } = params
  const monthSet = new Set(monthKeys)
  const runById = new Map(payrollRuns.map((r) => [r.id, r]))

  const rows: PayrollReportRow[] = []
  for (const rec of payrollRecords) {
    const run = runById.get(rec.payrollRunId)
    if (!run) continue
    const monthKey = run.periodStart.slice(0, 7)
    if (!monthSet.has(monthKey)) continue
    const { monthLabel } = formatMonthLabels(monthKey)

    rows.push({
      id: rec.id,
      monthKey,
      monthLabel: run.monthLabel || monthLabel,
      employeeCode: rec.employeeCode,
      fullName: rec.fullName,
      department: rec.department,
      basicSalary: rec.basicSalary,
      allowances: rec.allowancesTotal,
      attendanceAdjustment: rec.attendanceAdjustmentAmount,
      deductions: rec.deductionsTotal,
      grossSalary: rec.grossSalary,
      netSalary: rec.netSalary,
      runStatus: run.status,
    })
  }

  return rows.sort((a, b) => {
    if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey)
    return a.fullName.localeCompare(b.fullName)
  })
}

export function buildMonthlyStatistics(params: {
  monthKeys: string[]
  todayIso: string
  employees: ReportEmployeeInput[]
  attendanceRows: AttendanceReportRow[]
  attendanceRecords: ReportAttendanceInput[]
  leaveRows: LeaveReportRow[]
  leaveRequests: ReportLeaveInput[]
  payrollRows: PayrollReportRow[]
  holidays: Holiday[]
  priorAttendanceByMonth?: Map<string, number>
  priorLeaveByMonth?: Map<string, number>
}): MonthlyStatRecord[] {
  const {
    monthKeys,
    todayIso,
    employees,
    attendanceRows,
    attendanceRecords,
    leaveRows,
    leaveRequests,
    payrollRows,
    holidays,
    priorAttendanceByMonth,
    priorLeaveByMonth,
  } = params

  return monthKeys.map((monthKey) => {
    const { monthLabel, shortMonth } = formatMonthLabels(monthKey)
    const { start: monthStart, end: monthEnd } = getMonthDateBounds(monthKey)

    // Count weekdays (Mon-Fri) and active holidays in the month
    const monthDates = enumerateMonthDates(monthKey)
    const activeMonthHolidays = holidays.filter(
      (h) =>
        h.status === "Active" &&
        h.excludeFromAbsence &&
        h.date >= monthStart &&
        h.date <= monthEnd
    )
    const holidayDateSet = new Set(activeMonthHolidays.map((h) => h.date))
    let workingDays = 0
    for (const dateIso of monthDates) {
      const [y, m, d] = dateIso.split("-").map(Number)
      const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
      if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidayDateSet.has(dateIso)) {
        workingDays += 1
      }
    }

    const monthAttRows = attendanceRows.filter((r) => r.monthKey === monthKey)
    const presentCount = monthAttRows.reduce((s, r) => s + r.presentDays, 0)
    const lateCount = monthAttRows.reduce((s, r) => s + r.lateDays, 0)
    const absentCount = monthAttRows.reduce((s, r) => s + r.absentDays, 0)
    const totalScheduledEmpDays = monthAttRows.reduce(
      (s, r) => s + r.workingDays,
      0
    )
    const attendanceRate =
      totalScheduledEmpDays > 0
        ? roundOneDecimal((presentCount / totalScheduledEmpDays) * 100)
        : 0

    const monthWorkMinutes = attendanceRecords
      .filter(
        (r) =>
          r.attendanceDate.startsWith(monthKey) &&
          r.workMinutes !== null &&
          r.workMinutes > 0
      )
      .map((r) => r.workMinutes as number)
    const avgWorkHours =
      monthWorkMinutes.length > 0
        ? roundOneDecimal(
            monthWorkMinutes.reduce((a, b) => a + b, 0) /
              monthWorkMinutes.length /
              60
          )
        : 0

    // Headcount as of end of month (or today for current month)
    const asOfDate = monthEnd < todayIso ? monthEnd : todayIso
    const employedAsOf = employees.filter((e) => !e.startDate || e.startDate <= asOfDate)
    const activeHeadcount = employedAsOf.filter((e) => {
      if (e.status === "Active") return true
      if (e.deactivatedAt && e.deactivatedAt.slice(0, 10) > asOfDate) return true
      return false
    }).length
    const inactiveHeadcount = employedAsOf.length - activeHeadcount
    const newHires = employees.filter(
      (e) => e.startDate >= monthStart && e.startDate <= monthEnd
    ).length
    const retentionRate =
      employedAsOf.length > 0
        ? roundOneDecimal((activeHeadcount / employedAsOf.length) * 100)
        : 100

    // Leave stats
    const monthLeaveRows = leaveRows.filter((r) => r.monthKey === monthKey)
    const leaveDaysTaken = monthLeaveRows.reduce((s, r) => s + r.totalLeaveDays, 0)
    const noPayDays = monthLeaveRows.reduce((s, r) => s + r.noPayUsed, 0)
    const approvedRequests = leaveRequests.filter(
      (lr) =>
        lr.status === "Approved" &&
        lr.endDate >= monthStart &&
        lr.startDate <= monthEnd
    ).length
    const pendingRequests = leaveRequests.filter(
      (lr) =>
        lr.status === "Pending" &&
        lr.endDate >= monthStart &&
        lr.startDate <= monthEnd
    ).length

    // Payroll stats
    const monthPayrollRows = payrollRows.filter((r) => r.monthKey === monthKey)
    const totalGrossPayroll = monthPayrollRows.reduce(
      (s, r) => s + r.grossSalary,
      0
    )
    const totalNetPayroll = monthPayrollRows.reduce((s, r) => s + r.netSalary, 0)
    const totalDeductions = monthPayrollRows.reduce((s, r) => s + r.deductions, 0)
    const totalAllowances = monthPayrollRows.reduce((s, r) => s + r.allowances, 0)

    return {
      monthKey,
      monthLabel,
      shortMonth,
      workingDays,
      holidayDaysExcluded: activeMonthHolidays.length,
      attendanceRate,
      priorAttendanceRate: priorAttendanceByMonth?.get(monthKey) ?? attendanceRate,
      presentCount,
      lateCount,
      absentCount,
      avgWorkHours,
      totalHeadcount: employedAsOf.length,
      activeHeadcount,
      inactiveHeadcount,
      newHires,
      retentionRate,
      leaveDaysTaken,
      priorLeaveDaysTaken: priorLeaveByMonth?.get(monthKey) ?? leaveDaysTaken,
      approvedRequests,
      pendingRequests,
      noPayDays,
      totalGrossPayroll,
      totalNetPayroll,
      totalDeductions,
      totalAllowances,
    }
  })
}

export function buildDepartmentHeadcountComparison(
  employees: ReportEmployeeInput[],
  todayIso: string
): DepartmentHeadcountPoint[] {
  const todayDate = new Date(`${todayIso}T00:00:00Z`)
  todayDate.setUTCMonth(todayDate.getUTCMonth() - 3)
  const priorQuarterDate = todayDate.toISOString().slice(0, 10)

  const byDept = new Map<string, { current: number; prior: number }>()

  for (const emp of employees) {
    const entry = byDept.get(emp.department) ?? { current: 0, prior: 0 }
    if (emp.status === "Active") {
      entry.current += 1
    }
    const startedBeforePrior = !emp.startDate || emp.startDate <= priorQuarterDate
    const activeAtPrior =
      emp.status === "Active" ||
      (emp.deactivatedAt !== null && emp.deactivatedAt.slice(0, 10) > priorQuarterDate)
    if (startedBeforePrior && activeAtPrior) {
      entry.prior += 1
    }
    byDept.set(emp.department, entry)
  }

  return Array.from(byDept.entries())
    .map(([department, counts]) => ({
      department: department === "People Operations" ? "People Ops" : department,
      current: counts.current,
      prior: counts.prior,
    }))
    .sort((a, b) => b.current - a.current)
}

export function buildReportCsv(
  category: ReportCategory | "all",
  data: {
    attendance: AttendanceReportRow[]
    employees: EmployeeReportRow[]
    leave: LeaveReportRow[]
    payroll: PayrollReportRow[]
    monthly: MonthlyStatRecord[]
  },
  options?: {
    includeDeactivated?: boolean
    includeHolidayNotes?: boolean
  }
): { csv: string; rowCount: number } {
  const escape = (val: string | number) => {
    const str = String(val)
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const includeHolidayNotes = options?.includeHolidayNotes ?? true
  const includeDeactivated = options?.includeDeactivated ?? true

  if (category === "attendance") {
    const header = [
      "Month",
      "Employee Code",
      "Employee Name",
      "Department",
      "Location",
      "Working Days",
      "Present Days",
      "Late Days",
      "Absent Days",
      ...(includeHolidayNotes ? ["Holidays Excluded"] : []),
      "Avg Check-In",
      "Attendance Rate %",
    ]
    const rows = data.attendance.map((r) => [
      r.monthKey,
      r.employeeCode,
      r.fullName,
      r.department,
      r.location,
      r.workingDays,
      r.presentDays,
      r.lateDays,
      r.absentDays,
      ...(includeHolidayNotes ? [r.holidaysExcluded] : []),
      r.avgCheckIn,
      `${r.attendanceRate}%`,
    ])
    return {
      csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
      rowCount: rows.length,
    }
  }

  if (category === "employees") {
    const scopedEmployees = includeDeactivated
      ? data.employees
      : data.employees.filter((e) => e.status === "Active")
    const header = [
      "Employee Code",
      "Employee Name",
      "Department",
      "Job Title",
      "Employment Type",
      "Status",
      "Start Date",
      "Location",
      "Attendance Days",
      "Leave Taken Days",
      "Payroll Runs",
    ]
    const rows = scopedEmployees.map((r) => [
      r.employeeCode,
      r.fullName,
      r.department,
      r.jobTitle,
      r.employmentType,
      r.status,
      r.startDate,
      r.location,
      r.attendanceDays,
      r.leaveTakenDays,
      r.payrollRuns,
    ])
    return {
      csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
      rowCount: rows.length,
    }
  }

  if (category === "leave") {
    const header = [
      "Month",
      "Employee Code",
      "Employee Name",
      "Department",
      "Annual Leave",
      "Casual Leave",
      "Medical Leave",
      "No-Pay Leave",
      ...(includeHolidayNotes ? ["Holidays Excluded"] : []),
      "Total Leave Days",
      "Pending Requests",
    ]
    const rows = data.leave.map((r) => [
      r.monthKey,
      r.employeeCode,
      r.fullName,
      r.department,
      r.annualUsed,
      r.casualUsed,
      r.medicalUsed,
      r.noPayUsed,
      ...(includeHolidayNotes ? [r.holidaysExcluded] : []),
      r.totalLeaveDays,
      r.pendingCount,
    ])
    return {
      csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
      rowCount: rows.length,
    }
  }

  if (category === "payroll") {
    const header = [
      "Month",
      "Employee Code",
      "Employee Name",
      "Department",
      "Basic Salary",
      "Allowances",
      "Attendance Adjustment",
      "Deductions",
      "Gross Salary",
      "Net Salary",
      "Run Status",
    ]
    const rows = data.payroll.map((r) => [
      r.monthLabel,
      r.employeeCode,
      r.fullName,
      r.department,
      formatLkr(r.basicSalary),
      formatLkr(r.allowances),
      formatLkr(r.attendanceAdjustment),
      formatLkr(r.deductions),
      formatLkr(r.grossSalary),
      formatLkr(r.netSalary),
      r.runStatus,
    ])
    return {
      csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
      rowCount: rows.length,
    }
  }

  const header = [
    "Month",
    "Working Days",
    ...(includeHolidayNotes ? ["Holidays Excluded"] : []),
    "Attendance Rate %",
    "Active Headcount",
    "Inactive Headcount",
    "Leave Days Taken",
    "Gross Payroll (LKR)",
    "Net Payroll (LKR)",
  ]
  const rows = data.monthly.map((m) => [
    m.monthLabel,
    m.workingDays,
    ...(includeHolidayNotes ? [m.holidayDaysExcluded] : []),
    `${m.attendanceRate}%`,
    m.activeHeadcount,
    m.inactiveHeadcount,
    m.leaveDaysTaken,
    formatLkr(m.totalGrossPayroll),
    formatLkr(m.totalNetPayroll),
  ])
  return {
    csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
    rowCount: rows.length,
  }
}
