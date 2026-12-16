import type { AttendanceStatus } from "@/lib/mock-attendance"

export type AttendanceVerificationMethod = "Face" | "PIN" | "System" | "—"

export interface WorkSchedule {
  id: string
  name: string
  location: string
  workDays: number[]
  startTime: string // HH:MM:SS or HH:MM
  endTime: string // HH:MM:SS or HH:MM
  breakMinutes: number
  graceMinutes: number
  halfDayThresholdHours: number
  isDefault: boolean
  status: "Active" | "Inactive"
}

export interface AttendanceEmployee {
  id: string
  profileId: string | null
  employeeCode: string
  name: string
  role: string
  department: string
  location: string
  status: "Active" | "Inactive"
  startDate: string
  workScheduleId: string | null
  pinConfigured: boolean
  pinLockedUntil?: string | null
  faceConsentGiven: boolean
  faceEnrolled?: boolean
}

export interface ApprovedLeaveSpan {
  id: string
  employeeId: string
  leaveType: string
  startDate: string
  endDate: string
}

export interface AttendanceRecordItem {
  id: string
  employeeId: string
  employeeCode: string
  name: string
  role: string
  department: string
  location: string
  date: string
  checkIn: string
  checkOut: string
  checkInAt: string | null
  checkOutAt: string | null
  workHours: string
  workMinutes: number | null
  method: AttendanceVerificationMethod
  status: AttendanceStatus
  isHolidayExcluded: boolean
  isSynthetic?: boolean
  note?: string | null
}
