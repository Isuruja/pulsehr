import assert from "node:assert/strict"
import test from "node:test"
import type { Holiday } from "../../mock-holidays"
import type {
  ApprovedLeaveSpan,
  AttendanceRecordItem,
  WorkSchedule,
} from "../../attendance/types"
import {
  calculateMonthlyPayroll,
  normalizePayrollPolicy,
} from "../calculations"
import {
  DEFAULT_PAYROLL_POLICY,
  type PayrollEmployeeProfile,
} from "../types"

const schedule: WorkSchedule = {
  id: "sched-1",
  name: "Standard Colombo",
  location: "Colombo HQ",
  workDays: [1, 2, 3, 4, 5],
  startTime: "09:00:00",
  endTime: "17:00:00",
  graceMinutes: 15,
  breakMinutes: 60,
  halfDayThresholdHours: 4,
  isDefault: true,
  status: "Active",
}

const holidays: Holiday[] = [
  {
    id: "hol-1",
    name: "Unduvap Full Moon Poya Day",
    date: "2026-12-23",
    category: "Poya Day",
    scope: "All Staff",
    excludeFromAbsence: true,
    status: "Active",
  },
  {
    id: "hol-2",
    name: "Christmas Day",
    date: "2026-12-25",
    category: "Public Holiday",
    scope: "All Staff",
    excludeFromAbsence: true,
    status: "Active",
  },
]

const baseEmployee: PayrollEmployeeProfile = {
  id: "emp-1",
  profileId: null,
  employeeCode: "EMP-001",
  name: "Nadeesha Perera",
  role: "Employee",
  department: "Engineering",
  location: "Colombo HQ",
  status: "Active",
  startDate: "2025-01-01",
  workScheduleId: "sched-1",
  jobTitle: "Senior Software Engineer",
  salaryStructure: {
    id: "sal-1",
    employeeId: "emp-1",
    currency: "LKR",
    basicSalary: 210000,
    allowances: [
      { label: "Transport Allowance", amount: 20000 },
      { label: "Internet Stipend", amount: 10000 },
    ],
    fixedDeductions: [{ label: "APIT Income Tax", amount: 15000 }],
    bankName: "Commercial Bank",
    bankAccountMasked: "•••• 4821",
    paymentMethod: "Bank Transfer",
    epfApplicable: true,
    etfApplicable: true,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    status: "Active",
  },
}

const leavePolicies = [
  { leaveType: "Annual Leave", isPaid: true },
  { leaveType: "Casual Leave", isPaid: true },
  { leaveType: "Medical Leave", isPaid: true },
  { leaveType: "No-Pay Leave", isPaid: false },
]

// Helper to generate Mon-Fri attendance for Dec 1-31, 2026 excluding holidays & specific dates
function buildAttendanceForDec2026(
  skipDates: Set<string>,
  overrides: Record<string, Partial<AttendanceRecordItem>> = {}
): AttendanceRecordItem[] {
  const records: AttendanceRecordItem[] = []
  for (let day = 1; day <= 31; day++) {
    const iso = `2026-12-${String(day).padStart(2, "0")}`
    const utcDay = new Date(Date.UTC(2026, 11, day)).getUTCDay()
    if (utcDay === 0 || utcDay === 6) continue
    if (iso === "2026-12-23" || iso === "2026-12-25") continue
    if (skipDates.has(iso)) continue
    const ov = overrides[iso] ?? {}
    records.push({
      id: `att-${iso}`,
      employeeId: "emp-1",
      employeeCode: "EMP-001",
      name: "Nadeesha Perera",
      role: "Employee",
      department: "Engineering",
      location: "Colombo HQ",
      date: iso,
      checkIn: "09:00",
      checkOut: "17:00",
      checkInAt: null,
      checkOutAt: null,
      workHours: "8h 00m",
      workMinutes: 480,
      method: "PIN",
      status: "Present",
      isHolidayExcluded: false,
      ...ov,
    })
  }
  return records
}

test("calculateMonthlyPayroll computes full salary with paid leave and excluded holidays", () => {
  const approvedLeaves: ApprovedLeaveSpan[] = [
    {
      id: "lv-1",
      employeeId: "emp-1",
      leaveType: "Annual Leave",
      startDate: "2026-12-14",
      endDate: "2026-12-15",
    },
  ]

  const attendanceRecords = buildAttendanceForDec2026(
    new Set(["2026-12-14", "2026-12-15"])
  )

  const result = calculateMonthlyPayroll({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-31",
    todayIso: "2026-12-31",
    policy: DEFAULT_PAYROLL_POLICY,
    employees: [baseEmployee],
    schedules: [schedule],
    holidays,
    approvedLeaves,
    leavePolicies,
    attendanceRecords,
  })

  // Dec 2026 has 23 weekdays minus 2 holidays (23rd & 25th) = 21 working days
  assert.equal(result.workingDays, 21)
  assert.equal(result.holidayCount, 2)
  assert.equal(result.headcount, 1)

  const rec = result.records[0]
  assert.equal(rec.presentDays, 19)
  assert.equal(rec.paidLeaveDays, 2)
  assert.equal(rec.holidayDaysExcluded, 2)
  assert.equal(rec.unpaidAbsenceDays, 0)
  assert.equal(rec.attendanceAdjustmentAmount, 0)
  assert.equal(rec.overtimeAmount, 0)
  assert.equal(rec.grossSalary, 240000) // 210,000 + 30,000
  assert.equal(rec.epfEmployeeAmount, 16800) // 8% of 210,000
  assert.equal(rec.epfEmployerAmount, 25200) // 12% of 210,000
  assert.equal(rec.etfEmployerAmount, 6300) // 3% of 210,000
  assert.equal(rec.deductionsTotal, 31800) // 16,800 + 15,000 APIT
  assert.equal(rec.netSalary, 208200) // 240,000 - 31,800
})

test("calculateMonthlyPayroll deducts unpaid absence and No-Pay Leave when configured", () => {
  const approvedLeaves: ApprovedLeaveSpan[] = [
    {
      id: "lv-nopay",
      employeeId: "emp-1",
      leaveType: "No-Pay Leave",
      startDate: "2026-12-10",
      endDate: "2026-12-10",
    },
  ]

  // Skip 2026-12-10 (No-Pay Leave) and 2026-12-11 (unexcused absence)
  const attendanceRecords = buildAttendanceForDec2026(
    new Set(["2026-12-10", "2026-12-11"])
  )

  const result = calculateMonthlyPayroll({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-31",
    todayIso: "2026-12-31",
    policy: DEFAULT_PAYROLL_POLICY,
    employees: [baseEmployee],
    schedules: [schedule],
    holidays,
    approvedLeaves,
    leavePolicies,
    attendanceRecords,
  })

  const rec = result.records[0]
  assert.equal(rec.unpaidAbsenceDays, 2)
  // Daily basic = 210,000 / 21 = 10,000 -> 2 days = -20,000
  assert.equal(rec.attendanceAdjustmentAmount, -20000)
  assert.equal(rec.grossSalary, 220000) // 210,000 + 30,000 - 20,000
  // EPF base = 210,000 - 20,000 = 190,000 -> 8% = 15,200
  assert.equal(rec.epfEmployeeAmount, 15200)
  assert.equal(rec.netSalary, 220000 - (15200 + 15000))
})

test("calculateMonthlyPayroll respects optional overtime and late penalty policies", () => {
  const attendanceRecords = buildAttendanceForDec2026(new Set(), {
    "2026-12-02": { status: "Late" },
    "2026-12-03": { status: "Late" },
    "2026-12-04": { status: "Late" },
    "2026-12-07": { status: "Late" }, // 4th late > threshold 3
    "2026-12-08": { workMinutes: 600 }, // 2h overtime (10h - 8h)
  })

  const policy = normalizePayrollPolicy({
    ...DEFAULT_PAYROLL_POLICY,
    overtimeEnabled: true,
    overtimeRateMultiplier: 1.5,
    standardDailyHours: 8,
    lateDeductionEnabled: true,
    lateThresholdCount: 3,
    latePenaltyAmount: 1000,
  })

  const result = calculateMonthlyPayroll({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-31",
    todayIso: "2026-12-31",
    policy,
    employees: [baseEmployee],
    schedules: [schedule],
    holidays,
    approvedLeaves: [],
    leavePolicies,
    attendanceRecords,
  })

  const rec = result.records[0]
  assert.equal(rec.lateArrivals, 4)
  assert.equal(rec.attendanceAdjustmentAmount, -1000) // 1 excess late * 1,000
  assert.equal(rec.overtimeHours, 2)
  // Hourly rate = 210,000 / (21 * 8) = 1,250. 2h * 1,250 * 1.5 = 3,750
  assert.equal(rec.overtimeAmount, 3750)
  assert.equal(rec.grossSalary, 210000 + 30000 + 3750 - 1000)
})

test("normalizePayrollPolicy safely clamps invalid values", () => {
  const normalized = normalizePayrollPolicy({
    epfEmployeeRate: -5,
    payDayOfMonth: 99,
    overtimeRateMultiplier: 0.5,
    currency: "usd",
  })

  assert.equal(normalized.epfEmployeeRate, DEFAULT_PAYROLL_POLICY.epfEmployeeRate)
  assert.equal(normalized.payDayOfMonth, 31)
  assert.equal(normalized.overtimeRateMultiplier, 1)
  assert.equal(normalized.currency, "USD")
})
