import assert from "node:assert/strict"
import test from "node:test"
import type { ApprovedLeaveSpan, WorkSchedule } from "../../attendance/types"
import type { Holiday } from "../../mock-holidays"
import {
  buildAttendanceReportRows,
  buildDepartmentHeadcountComparison,
  buildLeaveReportRows,
  buildMonthlyStatistics,
  buildPayrollReportRows,
  buildReportCsv,
  enumerateMonthKeys,
  type ReportAttendanceInput,
  type ReportEmployeeInput,
  type ReportLeaveInput,
  type ReportPayrollRecordInput,
  type ReportPayrollRunInput,
} from "../aggregations"

const defaultSchedule: WorkSchedule = {
  id: "sched-1",
  name: "Standard Colombo",
  location: "Colombo HQ",
  startTime: "09:00:00",
  endTime: "17:30:00",
  graceMinutes: 15,
  breakMinutes: 60,
  halfDayThresholdHours: 4,
  workDays: [1, 2, 3, 4, 5],
  isDefault: true,
  status: "Active",
}

const employees: ReportEmployeeInput[] = [
  {
    id: "emp-1",
    employeeCode: "EMP-001",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Engineer",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2025-01-10",
    deactivatedAt: null,
    location: "Colombo HQ",
    workScheduleId: "sched-1",
  },
  {
    id: "emp-2",
    employeeCode: "EMP-002",
    fullName: "Kasun Silva",
    department: "Finance",
    jobTitle: "Accountant",
    employmentType: "Full-time",
    status: "Inactive",
    startDate: "2025-02-01",
    deactivatedAt: "2026-12-10T00:00:00Z",
    location: "Colombo HQ",
    workScheduleId: "sched-1",
  },
]

const holidays: Holiday[] = [
  {
    id: "hol-1",
    name: "Unduvap Full Moon Poya Day",
    date: "2026-12-04",
    category: "Poya Day",
    scope: "All Staff",
    excludeFromAbsence: true,
    status: "Active",
  },
]

test("enumerateMonthKeys returns inclusive month keys", () => {
  assert.deepEqual(enumerateMonthKeys("2026-10", "2026-12"), [
    "2026-10",
    "2026-11",
    "2026-12",
  ])
  assert.deepEqual(enumerateMonthKeys("2026-12", "2026-10"), [])
})

test("buildAttendanceReportRows excludes Sri Lankan holidays and approved leave from absences", () => {
  const attendanceRecords: ReportAttendanceInput[] = [
    {
      id: "att-1",
      employeeId: "emp-1",
      attendanceDate: "2026-12-01",
      checkInAt: "2026-12-01T03:20:00Z", // 08:50 Colombo
      workMinutes: 510,
      status: "Present",
      isHolidayExcluded: false,
    },
    {
      id: "att-2",
      employeeId: "emp-1",
      attendanceDate: "2026-12-02",
      checkInAt: "2026-12-02T03:50:00Z", // 09:20 Colombo
      workMinutes: 480,
      status: "Late",
      isHolidayExcluded: false,
    },
  ]

  const approvedLeaves: ApprovedLeaveSpan[] = [
    {
      id: "lv-1",
      employeeId: "emp-1",
      leaveType: "Annual Leave",
      startDate: "2026-12-03",
      endDate: "2026-12-04", // Dec 4 is Poya holiday
    },
  ]

  const rows = buildAttendanceReportRows({
    monthKeys: ["2026-12"],
    todayIso: "2026-12-07", // Dec 5-6 are Sat/Sun, Dec 7 is today
    employees: [employees[0]],
    attendanceRecords,
    approvedLeaves,
    holidays,
    schedules: [defaultSchedule],
  })

  assert.equal(rows.length, 1)
  const row = rows[0]
  assert.equal(row.presentDays, 2)
  assert.equal(row.lateDays, 1)
  assert.equal(row.absentDays, 0) // Dec 3 is leave, Dec 4 is Poya, Dec 5-6 weekend, Dec 7 is today
  assert.equal(row.holidaysExcluded, 1)
  assert.equal(row.workingDays, 2)
  assert.equal(row.attendanceRate, 100)
})

test("buildLeaveReportRows excludes Poya holidays from leave day counts", () => {
  const leaveRequests: ReportLeaveInput[] = [
    {
      id: "lv-1",
      employeeId: "emp-1",
      leaveType: "Annual Leave",
      startDate: "2026-12-03",
      endDate: "2026-12-04",
      status: "Approved",
    },
  ]

  const rows = buildLeaveReportRows({
    monthKeys: ["2026-12"],
    employees: [employees[0]],
    leaveRequests,
    holidays,
    schedules: [defaultSchedule],
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].annualUsed, 1)
  assert.equal(rows[0].holidaysExcluded, 1)
  assert.equal(rows[0].totalLeaveDays, 1)
})

test("buildPayrollReportRows and buildMonthlyStatistics aggregate LKR totals accurately", () => {
  const payrollRuns: ReportPayrollRunInput[] = [
    {
      id: "run-1",
      monthLabel: "December 2026",
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
      status: "Paid",
    },
  ]
  const payrollRecords: ReportPayrollRecordInput[] = [
    {
      id: "pr-1",
      payrollRunId: "run-1",
      employeeId: "emp-1",
      employeeCode: "EMP-001",
      fullName: "Nadeesha Perera",
      department: "Engineering",
      basicSalary: 250000,
      allowancesTotal: 25000,
      attendanceAdjustmentAmount: 0,
      deductionsTotal: 20000,
      grossSalary: 275000,
      netSalary: 255000,
    },
  ]

  const payrollRows = buildPayrollReportRows({
    monthKeys: ["2026-12"],
    payrollRuns,
    payrollRecords,
  })
  assert.equal(payrollRows.length, 1)
  assert.equal(payrollRows[0].netSalary, 255000)

  const monthly = buildMonthlyStatistics({
    monthKeys: ["2026-12"],
    todayIso: "2026-12-16",
    employees,
    attendanceRows: [],
    attendanceRecords: [],
    leaveRows: [],
    leaveRequests: [],
    payrollRows,
    holidays,
  })

  assert.equal(monthly.length, 1)
  assert.equal(monthly[0].totalGrossPayroll, 275000)
  assert.equal(monthly[0].totalNetPayroll, 255000)
  assert.equal(monthly[0].holidayDaysExcluded, 1)
  assert.equal(monthly[0].activeHeadcount, 1)
  assert.equal(monthly[0].inactiveHeadcount, 1)
})

test("buildDepartmentHeadcountComparison and buildReportCsv respect deactivated filter", () => {
  const deptCounts = buildDepartmentHeadcountComparison(employees, "2026-12-16")
  const fin = deptCounts.find((d) => d.department === "Finance")
  assert.equal(fin?.current, 0)
  assert.equal(fin?.prior, 1)

  const csvResult = buildReportCsv(
    "employees",
    {
      attendance: [],
      employees: [
        {
          id: "emp-1",
          employeeCode: "EMP-001",
          fullName: "Nadeesha Perera",
          department: "Engineering",
          jobTitle: "Senior Engineer",
          employmentType: "Full-time",
          status: "Active",
          startDate: "2025-01-10",
          location: "Colombo HQ",
          attendanceDays: 20,
          leaveTakenDays: 1,
          payrollRuns: 1,
        },
        {
          id: "emp-2",
          employeeCode: "EMP-002",
          fullName: "Kasun Silva",
          department: "Finance",
          jobTitle: "Accountant",
          employmentType: "Full-time",
          status: "Inactive",
          startDate: "2025-02-01",
          location: "Colombo HQ",
          attendanceDays: 10,
          leaveTakenDays: 0,
          payrollRuns: 1,
        },
      ],
      leave: [],
      payroll: [],
      monthly: [],
    },
    { includeDeactivated: false }
  )

  assert.equal(csvResult.rowCount, 1)
  assert.ok(!csvResult.csv.includes("Kasun Silva"))
})
