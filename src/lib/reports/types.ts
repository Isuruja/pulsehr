import type { AttendanceVerificationMethod } from "@/lib/attendance/types"
import type { AttendanceStatus } from "@/lib/mock-attendance"

export type ReportCategory = "attendance" | "employees" | "leave" | "payroll"
export type ExportFormat = "CSV" | "PDF" | "XLSX"
export type DatePreset =
  | "6m"
  | "quarter"
  | "current_month"
  | "last_month"
  | "two_months_ago"
  | "custom"

export interface MonthlyStatRecord {
  monthKey: string // YYYY-MM
  monthLabel: string
  shortMonth: string
  workingDays: number
  holidayDaysExcluded: number
  // Attendance
  attendanceRate: number
  priorAttendanceRate: number
  presentCount: number
  lateCount: number
  absentCount: number
  avgWorkHours: number
  // Employees
  totalHeadcount: number
  activeHeadcount: number
  inactiveHeadcount: number
  newHires: number
  retentionRate: number
  // Leave
  leaveDaysTaken: number
  priorLeaveDaysTaken: number
  approvedRequests: number
  pendingRequests: number
  noPayDays: number
  // Payroll (LKR)
  totalGrossPayroll: number
  totalNetPayroll: number
  totalDeductions: number
  totalAllowances: number
}

export interface DepartmentHeadcountPoint {
  department: string
  current: number
  prior: number
}

export interface AttendanceReportRow {
  id: string
  monthKey: string
  employeeCode: string
  fullName: string
  department: string
  location: string
  workingDays: number
  presentDays: number
  lateDays: number
  absentDays: number
  holidaysExcluded: number
  avgCheckIn: string
  attendanceRate: number
}

export interface EmployeeReportRow {
  id: string
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  employmentType: string
  status: "Active" | "Inactive"
  startDate: string
  location: string
  attendanceDays: number
  leaveTakenDays: number
  payrollRuns: number
}

export interface LeaveReportRow {
  id: string
  monthKey: string
  employeeCode: string
  fullName: string
  department: string
  annualUsed: number
  casualUsed: number
  medicalUsed: number
  noPayUsed: number
  holidaysExcluded: number
  totalLeaveDays: number
  pendingCount: number
}

export interface PayrollReportRow {
  id: string
  monthKey: string
  monthLabel: string
  employeeCode: string
  fullName: string
  department: string
  basicSalary: number
  allowances: number
  attendanceAdjustment: number
  deductions: number
  grossSalary: number
  netSalary: number
  runStatus: "Paid" | "Approved" | "Draft"
}

export interface ExportHistoryItem {
  id: string
  fileName: string
  category: ReportCategory | "all"
  format: ExportFormat
  dateRangeLabel: string
  departmentScope: string
  generatedAt: string
  generatedBy: string
  rowCount: number
  status: "Completed"
}

export interface ReportsCapabilities {
  canViewAttendance: boolean
  canViewEmployees: boolean
  canViewLeave: boolean
  canViewPayroll: boolean
}

export interface ReportsDatePresetOption {
  id: Exclude<DatePreset, "custom">
  label: string
  from: string
  to: string
}

export interface ReportsWorkspaceData {
  todayIso: string
  currentMonthKey: string
  loadedFromMonth: string
  loadedToMonth: string
  scopeLabel: string
  actorName: string
  departments: string[]
  datePresets: ReportsDatePresetOption[]
  capabilities: ReportsCapabilities
  monthlyStatistics: MonthlyStatRecord[]
  departmentHeadcount: DepartmentHeadcountPoint[]
  attendanceRows: AttendanceReportRow[]
  employeeRows: EmployeeReportRow[]
  leaveRows: LeaveReportRow[]
  payrollRows: PayrollReportRow[]
  exportHistory: ExportHistoryItem[]
  error: string | null
}

export interface DashboardKpiMetric {
  id: "total-employees" | "present-today" | "absent-today" | "late-arrivals"
  label: string
  value: string
  delta: string
  detail: string
  tone: "positive" | "neutral"
}

export interface DashboardAttendanceChartPoint {
  label: string
  present: number
  previous: number
}

export interface DashboardAttendanceRecord {
  id: string
  employeeCode: string
  name: string
  role: string
  department: string
  checkIn: string
  method: AttendanceVerificationMethod
  status: AttendanceStatus
}

export interface DashboardHolidayItem {
  id: string
  name: string
  date: string
  type: string
}

export interface DashboardData {
  todayIso: string
  scopeLabel: string
  kpis: DashboardKpiMetric[]
  attendanceChart: Record<"week" | "twoWeeks", DashboardAttendanceChartPoint[]>
  recentAttendance: DashboardAttendanceRecord[]
  pendingLeaveCount: number
  upcomingHolidays: DashboardHolidayItem[]
  canAddEmployee: boolean
  canRecordCheckIn: boolean
  canReviewLeave: boolean
  canExportReport: boolean
  error: string | null
}
