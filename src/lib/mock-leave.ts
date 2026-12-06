import type { Department, EmployeeRole } from "@/lib/mock-employees"
import { initialHolidays, type Holiday } from "@/lib/mock-holidays"

export const leaveTypes = [
  "Annual Leave",
  "Casual Leave",
  "Medical Leave",
  "No-Pay Leave",
] as const

export type LeaveType = (typeof leaveTypes)[number]

export type PaidLeaveType = Exclude<LeaveType, "No-Pay Leave">

export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled"

export interface LeaveBalanceItem {
  type: PaidLeaveType
  allocated: number
  used: number
  pending: number
}

export interface EmployeeLeaveProfile {
  employeeId: string
  employeeCode: string
  employeeName: string
  department: Department
  jobTitle: string
  balances: LeaveBalanceItem[]
  noPayDaysUsed: number
}

export interface LeaveRequest {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  department: Department
  jobTitle: string
  leaveType: LeaveType
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  daysCount: number
  excludedHolidays: string[]
  reason: string
  status: LeaveStatus
  submittedAt: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
}

export interface RolePersona {
  role: EmployeeRole
  employeeId: string
  employeeCode: string
  name: string
  jobTitle: string
  department: Department
  scopeLabel: string
  assignedDepartments: readonly Department[] | "ALL"
}

export const rolePersonas: Record<EmployeeRole, RolePersona> = {
  Admin: {
    role: "Admin",
    employeeId: "emp-admin",
    employeeCode: "EMP-0001",
    name: "Sanduni Ratnayake",
    jobTitle: "Head of People & Admin",
    department: "People Operations",
    scopeLabel: "Full organization access · All departments",
    assignedDepartments: "ALL",
  },
  "HR Manager": {
    role: "HR Manager",
    employeeId: "emp-hr",
    employeeCode: "EMP-0042",
    name: "Amaya Karunaratne",
    jobTitle: "HR Manager",
    department: "People Operations",
    scopeLabel:
      "Assigned scope: Engineering, Product, Operations, Customer Success",
    assignedDepartments: [
      "Engineering",
      "Product",
      "Operations",
      "Customer Success",
    ],
  },
  Employee: {
    role: "Employee",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    name: "Nadeesha Perera",
    jobTitle: "Senior Software Engineer",
    department: "Engineering",
    scopeLabel: "Self-service only · Own leave balances & requests",
    assignedDepartments: [],
  },
}

export const leaveTypeMeta: Record<
  LeaveType,
  {
    shortLabel: string
    description: string
    defaultAllowance: number | null
  }
> = {
  "Annual Leave": {
    shortLabel: "Annual",
    description: "Planned vacation and personal time off",
    defaultAllowance: 14,
  },
  "Casual Leave": {
    shortLabel: "Casual",
    description: "Short-notice personal or family errands",
    defaultAllowance: 7,
  },
  "Medical Leave": {
    shortLabel: "Medical",
    description: "Illness, recovery, or medical appointments",
    defaultAllowance: 7,
  },
  "No-Pay Leave": {
    shortLabel: "No-Pay",
    description: "Unpaid leave when paid entitlements are exhausted",
    defaultAllowance: null,
  },
}

/**
 * Computes working days between startDate and endDate (inclusive),
 * excluding weekends (Sat/Sun) and active Sri Lankan holidays marked for absence exclusion.
 */
export function calculateLeaveDays(
  startDate: string,
  endDate: string,
  holidays: Holiday[] = initialHolidays
): {
  daysCount: number
  totalCalendarDays: number
  excludedHolidays: string[]
  weekendDays: number
} {
  if (!startDate || !endDate || endDate < startDate) {
    return {
      daysCount: 0,
      totalCalendarDays: 0,
      excludedHolidays: [],
      weekendDays: 0,
    }
  }

  const holidayMap = new Map<string, string>()
  for (const holiday of holidays) {
    if (holiday.status === "Active" && holiday.excludeFromAbsence) {
      holidayMap.set(holiday.date, holiday.name)
    }
  }

  const [sy, sm, sd] = startDate.split("-").map(Number)
  const [ey, em, ed] = endDate.split("-").map(Number)
  const current = new Date(sy, sm - 1, sd)
  const end = new Date(ey, em - 1, ed)

  let daysCount = 0
  let totalCalendarDays = 0
  let weekendDays = 0
  const excludedHolidays: string[] = []

  while (current <= end) {
    totalCalendarDays += 1
    const dayOfWeek = current.getDay()
    const iso = `${current.getFullYear()}-${String(
      current.getMonth() + 1
    ).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`

    const holidayName = holidayMap.get(iso)
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendDays += 1
    } else if (holidayName) {
      excludedHolidays.push(holidayName)
    } else {
      daysCount += 1
    }

    current.setDate(current.getDate() + 1)
  }

  return {
    daysCount,
    totalCalendarDays,
    excludedHolidays,
    weekendDays,
  }
}

export const initialEmployeeLeaveProfiles: EmployeeLeaveProfile[] = [
  {
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    employeeName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 5, pending: 2 },
      { type: "Casual Leave", allocated: 7, used: 2, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 1, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-2",
    employeeCode: "EMP-0089",
    employeeName: "Kasun Jayawardena",
    department: "Product",
    jobTitle: "Product Designer",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 6, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 3, pending: 2 },
      { type: "Medical Leave", allocated: 7, used: 2, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-3",
    employeeCode: "EMP-0114",
    employeeName: "Fathima Rizwan",
    department: "Finance",
    jobTitle: "Payroll Specialist",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 4, pending: 3 },
      { type: "Casual Leave", allocated: 7, used: 1, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 0, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-4",
    employeeCode: "EMP-0203",
    employeeName: "Dinesh Silva",
    department: "Operations",
    jobTitle: "Operations Coordinator",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 3, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 2, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 1, pending: 1 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-5",
    employeeCode: "EMP-0176",
    employeeName: "Tharushi Fernando",
    department: "People Operations",
    jobTitle: "People Partner",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 4, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 2, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 1, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-6",
    employeeCode: "EMP-0191",
    employeeName: "Praveen Kumar",
    department: "Customer Success",
    jobTitle: "Support Lead",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 7, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 4, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 2, pending: 0 },
    ],
    noPayDaysUsed: 1,
  },
  {
    employeeId: "emp-hr",
    employeeCode: "EMP-0042",
    employeeName: "Amaya Karunaratne",
    department: "People Operations",
    jobTitle: "HR Manager",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 3, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 1, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 0, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
  {
    employeeId: "emp-admin",
    employeeCode: "EMP-0001",
    employeeName: "Sanduni Ratnayake",
    department: "People Operations",
    jobTitle: "Head of People & Admin",
    balances: [
      { type: "Annual Leave", allocated: 14, used: 2, pending: 0 },
      { type: "Casual Leave", allocated: 7, used: 1, pending: 0 },
      { type: "Medical Leave", allocated: 7, used: 0, pending: 0 },
    ],
    noPayDaysUsed: 0,
  },
]

export const initialLeaveRequests: LeaveRequest[] = [
  {
    id: "lv-101",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    employeeName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    leaveType: "Annual Leave",
    startDate: "2026-12-22",
    endDate: "2026-12-24",
    daysCount: 2,
    excludedHolidays: ["Unduvap Full Moon Poya Day"],
    reason: "Year-end family trip to Galle; sprint handoff completed.",
    status: "Pending",
    submittedAt: "2026-12-04",
  },
  {
    id: "lv-102",
    employeeId: "emp-2",
    employeeCode: "EMP-0089",
    employeeName: "Kasun Jayawardena",
    department: "Product",
    jobTitle: "Product Designer",
    leaveType: "Casual Leave",
    startDate: "2026-12-10",
    endDate: "2026-12-11",
    daysCount: 2,
    excludedHolidays: [],
    reason: "Attending family ceremony in Kandy.",
    status: "Pending",
    submittedAt: "2026-12-05",
  },
  {
    id: "lv-103",
    employeeId: "emp-4",
    employeeCode: "EMP-0203",
    employeeName: "Dinesh Silva",
    department: "Operations",
    jobTitle: "Operations Coordinator",
    leaveType: "Medical Leave",
    startDate: "2026-12-07",
    endDate: "2026-12-07",
    daysCount: 1,
    excludedHolidays: [],
    reason: "Scheduled dental procedure and recovery.",
    status: "Pending",
    submittedAt: "2026-12-05",
  },
  {
    id: "lv-104",
    employeeId: "emp-3",
    employeeCode: "EMP-0114",
    employeeName: "Fathima Rizwan",
    department: "Finance",
    jobTitle: "Payroll Specialist",
    leaveType: "Annual Leave",
    startDate: "2026-12-28",
    endDate: "2026-12-30",
    daysCount: 3,
    excludedHolidays: [],
    reason: "Post-payroll year-end break after December close.",
    status: "Pending",
    submittedAt: "2026-12-03",
  },
  {
    id: "lv-105",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    employeeName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    leaveType: "Annual Leave",
    startDate: "2026-10-14",
    endDate: "2026-10-16",
    daysCount: 3,
    excludedHolidays: [],
    reason: "Annual family break.",
    status: "Approved",
    submittedAt: "2026-10-02",
    reviewedBy: "Amaya Karunaratne",
    reviewedAt: "2026-10-03",
    reviewNote: "Approved. Coverage arranged with platform team.",
  },
  {
    id: "lv-106",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    employeeName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    leaveType: "Casual Leave",
    startDate: "2026-09-08",
    endDate: "2026-09-09",
    daysCount: 2,
    excludedHolidays: [],
    reason: "Personal vehicle registration and bank paperwork.",
    status: "Approved",
    submittedAt: "2026-09-04",
    reviewedBy: "Amaya Karunaratne",
    reviewedAt: "2026-09-05",
  },
  {
    id: "lv-107",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    employeeName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    leaveType: "Medical Leave",
    startDate: "2026-07-22",
    endDate: "2026-07-22",
    daysCount: 1,
    excludedHolidays: [],
    reason: "Fever and doctor consultation.",
    status: "Approved",
    submittedAt: "2026-07-22",
    reviewedBy: "Amaya Karunaratne",
    reviewedAt: "2026-07-22",
  },
  {
    id: "lv-108",
    employeeId: "emp-6",
    employeeCode: "EMP-0191",
    employeeName: "Praveen Kumar",
    department: "Customer Success",
    jobTitle: "Support Lead",
    leaveType: "No-Pay Leave",
    startDate: "2026-11-18",
    endDate: "2026-11-18",
    daysCount: 1,
    excludedHolidays: [],
    reason: "Personal travel extension.",
    status: "Approved",
    submittedAt: "2026-11-12",
    reviewedBy: "Amaya Karunaratne",
    reviewedAt: "2026-11-13",
    reviewNote: "Approved as unpaid leave.",
  },
  {
    id: "lv-109",
    employeeId: "emp-2",
    employeeCode: "EMP-0089",
    employeeName: "Kasun Jayawardena",
    department: "Product",
    jobTitle: "Product Designer",
    leaveType: "Annual Leave",
    startDate: "2026-11-25",
    endDate: "2026-11-27",
    daysCount: 3,
    excludedHolidays: [],
    reason: "Extended weekend trip.",
    status: "Rejected",
    submittedAt: "2026-11-20",
    reviewedBy: "Amaya Karunaratne",
    reviewedAt: "2026-11-21",
    reviewNote: "Overlaps with Q4 design freeze; please reschedule to December.",
  },
  {
    id: "lv-110",
    employeeId: "emp-5",
    employeeCode: "EMP-0176",
    employeeName: "Tharushi Fernando",
    department: "People Operations",
    jobTitle: "People Partner",
    leaveType: "Casual Leave",
    startDate: "2026-11-04",
    endDate: "2026-11-05",
    daysCount: 2,
    excludedHolidays: [],
    reason: "Personal errands.",
    status: "Approved",
    submittedAt: "2026-10-29",
    reviewedBy: "Sanduni Ratnayake",
    reviewedAt: "2026-10-30",
  },
]
