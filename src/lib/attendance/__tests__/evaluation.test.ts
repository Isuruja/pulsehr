import assert from "node:assert/strict"
import test from "node:test"
import {
  buildDailyAttendanceEntries,
  evaluateCheckInStatus,
  findApplicableHoliday,
  findApprovedLeave,
} from "../evaluation"
import type {
  ApprovedLeaveSpan,
  AttendanceEmployee,
  AttendanceRecordItem,
  WorkSchedule,
} from "../types"
import type { Holiday } from "../../mock-holidays"

const defaultSchedule: WorkSchedule = {
  id: "sch-colombo",
  name: "Colombo HQ Standard Shift",
  location: "Colombo HQ",
  workDays: [1, 2, 3, 4, 5], // Mon - Fri
  startTime: "08:45",
  endTime: "17:30",
  breakMinutes: 45,
  graceMinutes: 15,
  halfDayThresholdHours: 4,
  isDefault: true,
  status: "Active",
}

const employees: AttendanceEmployee[] = [
  {
    id: "emp-1",
    profileId: null,
    employeeCode: "EMP-0142",
    name: "Nadeesha Perera",
    role: "Senior Software Engineer",
    department: "Engineering",
    location: "Colombo HQ",
    status: "Active",
    startDate: "2024-01-01",
    workScheduleId: "sch-colombo",
    pinConfigured: true,
    faceConsentGiven: true,
  },
  {
    id: "emp-2",
    profileId: null,
    employeeCode: "EMP-0191",
    name: "Praveen Kumar",
    role: "Support Lead",
    department: "Customer Success",
    location: "Kandy Branch",
    status: "Active",
    startDate: "2024-01-01",
    workScheduleId: null,
    pinConfigured: false,
    faceConsentGiven: false,
  },
]

test("approved leave does not count as employee absence", () => {
  const approvedLeaves: ApprovedLeaveSpan[] = [
    {
      id: "lv-1",
      employeeId: "emp-1",
      leaveType: "Annual Leave",
      startDate: "2026-12-07",
      endDate: "2026-12-09",
    },
  ]

  const daily = buildDailyAttendanceEntries({
    dateIso: "2026-12-08", // Tuesday (working day)
    todayIso: "2026-12-11",
    employees,
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays: [],
    approvedLeaves,
  })

  const emp1 = daily.find((r) => r.employeeId === "emp-1")
  const emp2 = daily.find((r) => r.employeeId === "emp-2")

  assert.ok(emp1)
  assert.equal(emp1.status, "On Leave")
  assert.equal(emp1.note, "Annual Leave")
  assert.ok(emp2)
  assert.equal(emp2.status, "Absent")
})

test("applicable Sri Lankan holiday excludes employees from absence", () => {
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
      name: "Colombo HQ Foundation Day",
      date: "2026-12-10",
      category: "Company Holiday",
      scope: "Colombo HQ",
      excludeFromAbsence: true,
      status: "Active",
    },
  ]

  // All Staff holiday -> neither employee is marked Absent
  const poyaDay = buildDailyAttendanceEntries({
    dateIso: "2026-12-23",
    todayIso: "2026-12-24",
    employees,
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays,
    approvedLeaves: [],
  })
  assert.equal(poyaDay.filter((r) => r.status === "Absent").length, 0)

  // Location-scoped holiday -> Colombo HQ excluded, Kandy Branch still evaluated
  const colomboDay = buildDailyAttendanceEntries({
    dateIso: "2026-12-10",
    todayIso: "2026-12-11",
    employees,
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays,
    approvedLeaves: [],
  })
  assert.equal(
    colomboDay.find((r) => r.employeeId === "emp-1"),
    undefined
  )
  assert.equal(
    colomboDay.find((r) => r.employeeId === "emp-2")?.status,
    "Absent"
  )
})

test("non-working days per work schedule do not count as absence", () => {
  const weekend = buildDailyAttendanceEntries({
    dateIso: "2026-12-06", // Sunday
    todayIso: "2026-12-11",
    employees,
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays: [],
    approvedLeaves: [],
  })
  assert.equal(weekend.length, 0)
})

test("evaluateCheckInStatus uses Colombo timezone and schedule grace period", () => {
  // 08:59 AM Asia/Colombo (UTC+5:30) = 03:29 UTC (within 08:45 + 15m = 09:00)
  const onTime = new Date("2026-12-10T03:29:00.000Z")
  assert.equal(evaluateCheckInStatus(onTime, defaultSchedule), "Present")

  // 09:01 AM Asia/Colombo (UTC+5:30) = 03:31 UTC (after 09:00)
  const late = new Date("2026-12-10T03:31:00.000Z")
  assert.equal(evaluateCheckInStatus(late, defaultSchedule), "Late")
})

test("recorded Absent status is normalized if approved leave or holiday applies", () => {
  const recorded: AttendanceRecordItem[] = [
    {
      id: "att-1",
      employeeId: "emp-1",
      employeeCode: "EMP-0142",
      name: "Nadeesha Perera",
      role: "Senior Software Engineer",
      department: "Engineering",
      location: "Colombo HQ",
      date: "2026-12-08",
      checkIn: "—",
      checkOut: "—",
      checkInAt: null,
      checkOutAt: null,
      workHours: "—",
      workMinutes: null,
      method: "—",
      status: "Absent",
      isHolidayExcluded: false,
    },
  ]

  const daily = buildDailyAttendanceEntries({
    dateIso: "2026-12-08",
    todayIso: "2026-12-11",
    employees: [employees[0]],
    recordedEntries: recorded,
    schedules: [defaultSchedule],
    holidays: [],
    approvedLeaves: [
      {
        id: "lv-1",
        employeeId: "emp-1",
        leaveType: "Medical Leave",
        startDate: "2026-12-08",
        endDate: "2026-12-08",
      },
    ],
  })

  assert.equal(daily[0]?.status, "On Leave")
  assert.ok(findApprovedLeave("emp-1", "2026-12-08", [{
    id: "lv-1",
    employeeId: "emp-1",
    leaveType: "Medical Leave",
    startDate: "2026-12-08",
    endDate: "2026-12-08",
  }]))
  assert.equal(findApplicableHoliday("2026-12-08", "Colombo HQ", []), null)
})

test("approved leave spanning a Sri Lankan holiday treats holiday as holiday, not leave or absence", () => {
  const holidays: Holiday[] = [
    {
      id: "hol-poya",
      name: "Unduvap Full Moon Poya Day",
      date: "2026-12-23",
      category: "Poya Day",
      scope: "All Staff",
      excludeFromAbsence: true,
      status: "Active",
    },
  ]

  const approvedLeaves: ApprovedLeaveSpan[] = [
    {
      id: "lv-span",
      employeeId: "emp-1",
      leaveType: "Annual Leave",
      startDate: "2026-12-22",
      endDate: "2026-12-24",
    },
  ]

  const holidayEntry = buildDailyAttendanceEntries({
    dateIso: "2026-12-23", // Wednesday Poya Day
    todayIso: "2026-12-25",
    employees: [employees[0]],
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays,
    approvedLeaves,
  })
  assert.equal(holidayEntry.length, 0)

  const leaveEntry = buildDailyAttendanceEntries({
    dateIso: "2026-12-24", // Thursday working day
    todayIso: "2026-12-25",
    employees: [employees[0]],
    recordedEntries: [],
    schedules: [defaultSchedule],
    holidays,
    approvedLeaves,
  })
  assert.equal(leaveEntry[0]?.status, "On Leave")
})
