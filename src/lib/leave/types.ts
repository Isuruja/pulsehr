import type { AppRole } from "@/lib/auth/roles"
import type { Holiday } from "@/lib/mock-holidays"

export const LEAVE_TYPES = [
  "Annual Leave",
  "Casual Leave",
  "Medical Leave",
  "No-Pay Leave",
] as const

export type LeaveType = (typeof LEAVE_TYPES)[number]

export type PaidLeaveType = Exclude<LeaveType, "No-Pay Leave">

export const PAID_LEAVE_TYPES: PaidLeaveType[] = [
  "Annual Leave",
  "Casual Leave",
  "Medical Leave",
]

export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled"

export const LEAVE_TYPE_META: Record<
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

export interface LeaveBalanceItem {
  type: PaidLeaveType
  allocated: number
  used: number
  pending: number
}

export interface EmployeeLeaveProfile {
  employeeId: string
  profileId: string | null
  employeeCode: string
  employeeName: string
  department: string
  location: string
  jobTitle: string
  status: "Active" | "Inactive"
  workDays: number[]
  balances: LeaveBalanceItem[]
  noPayDaysUsed: number
}

export interface LeaveRequestItem {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  department: string
  location: string
  jobTitle: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  daysCount: number
  excludedHolidays: string[]
  reason: string
  status: LeaveStatus
  submittedAt: string
  reviewedById?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
  cancelledAt?: string
}

export interface LeaveWorkspaceUser {
  id: string
  fullName: string
  role: AppRole
  scopeLabel: string
  canApproveLeave: boolean
  assignedDepartments: string[]
}

export interface LeaveWorkspaceData {
  todayIso: string
  leaveYear: number
  currentUser: LeaveWorkspaceUser
  currentEmployeeId: string | null
  profiles: EmployeeLeaveProfile[]
  requests: LeaveRequestItem[]
  holidays: Holiday[]
  departments: string[]
  error: string | null
}
