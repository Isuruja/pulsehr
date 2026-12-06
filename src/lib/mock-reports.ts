import { type Department, type EmployeeStatus, type EmploymentType } from "@/lib/mock-employees"
import { formatLkr } from "@/lib/mock-payroll"

export type ReportCategory = "attendance" | "employees" | "leave" | "payroll"
export type ExportFormat = "CSV" | "PDF" | "XLSX"
export type DatePreset = "6m" | "q4" | "2026-12" | "2026-11" | "2026-10" | "custom"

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

export interface AttendanceReportRow {
  id: string
  monthKey: string
  employeeCode: string
  fullName: string
  department: Department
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
  department: Department
  jobTitle: string
  employmentType: EmploymentType
  status: EmployeeStatus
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
  department: Department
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
  department: Department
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

export const monthlyStatistics: MonthlyStatRecord[] = [
  {
    monthKey: "2026-07",
    monthLabel: "July 2026",
    shortMonth: "Jul",
    workingDays: 22,
    holidayDaysExcluded: 1,
    attendanceRate: 93.4,
    priorAttendanceRate: 91.8,
    presentCount: 226,
    lateCount: 11,
    absentCount: 5,
    avgWorkHours: 8.3,
    totalHeadcount: 242,
    activeHeadcount: 236,
    inactiveHeadcount: 6,
    newHires: 4,
    retentionRate: 98.3,
    leaveDaysTaken: 78,
    priorLeaveDaysTaken: 84,
    approvedRequests: 31,
    pendingRequests: 2,
    noPayDays: 3,
    totalGrossPayroll: 41250000,
    totalNetPayroll: 36840000,
    totalDeductions: 4410000,
    totalAllowances: 4820000,
  },
  {
    monthKey: "2026-08",
    monthLabel: "August 2026",
    shortMonth: "Aug",
    workingDays: 21,
    holidayDaysExcluded: 1,
    attendanceRate: 94.1,
    priorAttendanceRate: 92.5,
    presentCount: 229,
    lateCount: 9,
    absentCount: 5,
    avgWorkHours: 8.4,
    totalHeadcount: 245,
    activeHeadcount: 239,
    inactiveHeadcount: 6,
    newHires: 3,
    retentionRate: 98.8,
    leaveDaysTaken: 72,
    priorLeaveDaysTaken: 79,
    approvedRequests: 28,
    pendingRequests: 1,
    noPayDays: 2,
    totalGrossPayroll: 41980000,
    totalNetPayroll: 37510000,
    totalDeductions: 4470000,
    totalAllowances: 4950000,
  },
  {
    monthKey: "2026-09",
    monthLabel: "September 2026",
    shortMonth: "Sep",
    workingDays: 21,
    holidayDaysExcluded: 2,
    attendanceRate: 94.6,
    priorAttendanceRate: 93.0,
    presentCount: 231,
    lateCount: 8,
    absentCount: 4,
    avgWorkHours: 8.4,
    totalHeadcount: 247,
    activeHeadcount: 240,
    inactiveHeadcount: 7,
    newHires: 3,
    retentionRate: 98.4,
    leaveDaysTaken: 66,
    priorLeaveDaysTaken: 74,
    approvedRequests: 25,
    pendingRequests: 2,
    noPayDays: 2,
    totalGrossPayroll: 42450000,
    totalNetPayroll: 37920000,
    totalDeductions: 4530000,
    totalAllowances: 5010000,
  },
  {
    monthKey: "2026-10",
    monthLabel: "October 2026",
    shortMonth: "Oct",
    workingDays: 21,
    holidayDaysExcluded: 2,
    attendanceRate: 95.0,
    priorAttendanceRate: 93.2,
    presentCount: 234,
    lateCount: 7,
    absentCount: 4,
    avgWorkHours: 8.5,
    totalHeadcount: 250,
    activeHeadcount: 243,
    inactiveHeadcount: 7,
    newHires: 4,
    retentionRate: 98.9,
    leaveDaysTaken: 64,
    priorLeaveDaysTaken: 71,
    approvedRequests: 24,
    pendingRequests: 1,
    noPayDays: 1,
    totalGrossPayroll: 43120000,
    totalNetPayroll: 38560000,
    totalDeductions: 4560000,
    totalAllowances: 5120000,
  },
  {
    monthKey: "2026-11",
    monthLabel: "November 2026",
    shortMonth: "Nov",
    workingDays: 20,
    holidayDaysExcluded: 2,
    attendanceRate: 94.8,
    priorAttendanceRate: 93.7,
    presentCount: 235,
    lateCount: 8,
    absentCount: 4,
    avgWorkHours: 8.4,
    totalHeadcount: 253,
    activeHeadcount: 246,
    inactiveHeadcount: 7,
    newHires: 3,
    retentionRate: 99.2,
    leaveDaysTaken: 69,
    priorLeaveDaysTaken: 76,
    approvedRequests: 27,
    pendingRequests: 3,
    noPayDays: 2,
    totalGrossPayroll: 43680000,
    totalNetPayroll: 39050000,
    totalDeductions: 4630000,
    totalAllowances: 5240000,
  },
  {
    monthKey: "2026-12",
    monthLabel: "December 2026",
    shortMonth: "Dec",
    workingDays: 21,
    holidayDaysExcluded: 2,
    attendanceRate: 95.6,
    priorAttendanceRate: 94.1,
    presentCount: 237,
    lateCount: 6,
    absentCount: 3,
    avgWorkHours: 8.5,
    totalHeadcount: 256,
    activeHeadcount: 248,
    inactiveHeadcount: 8,
    newHires: 4,
    retentionRate: 99.1,
    leaveDaysTaken: 61,
    priorLeaveDaysTaken: 73,
    approvedRequests: 23,
    pendingRequests: 4,
    noPayDays: 1,
    totalGrossPayroll: 44350000,
    totalNetPayroll: 39680000,
    totalDeductions: 4670000,
    totalAllowances: 5380000,
  },
]

export const departmentHeadcountComparison = [
  { department: "Engineering", current: 86, prior: 80 },
  { department: "Operations", current: 48, prior: 45 },
  { department: "Customer Success", current: 42, prior: 39 },
  { department: "Product", current: 28, prior: 26 },
  { department: "Growth", current: 22, prior: 20 },
  { department: "Finance", current: 16, prior: 15 },
  { department: "People Ops", current: 14, prior: 13 },
]

export const attendanceReportRows: AttendanceReportRow[] = [
  {
    id: "ar-1",
    monthKey: "2026-12",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 20,
    lateDays: 1,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "08:52 AM",
    attendanceRate: 98.2,
  },
  {
    id: "ar-2",
    monthKey: "2026-12",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "Product",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 21,
    lateDays: 0,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "08:46 AM",
    attendanceRate: 100.0,
  },
  {
    id: "ar-3",
    monthKey: "2026-12",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    department: "Finance",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 19,
    lateDays: 1,
    absentDays: 1,
    holidaysExcluded: 2,
    avgCheckIn: "08:58 AM",
    attendanceRate: 93.8,
  },
  {
    id: "ar-4",
    monthKey: "2026-12",
    employeeCode: "EMP-0203",
    fullName: "Dinesh Silva",
    department: "Operations",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 18,
    lateDays: 2,
    absentDays: 1,
    holidaysExcluded: 2,
    avgCheckIn: "09:11 AM",
    attendanceRate: 90.5,
  },
  {
    id: "ar-5",
    monthKey: "2026-12",
    employeeCode: "EMP-0176",
    fullName: "Tharushi Fernando",
    department: "People Operations",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 21,
    lateDays: 0,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "08:41 AM",
    attendanceRate: 100.0,
  },
  {
    id: "ar-6",
    monthKey: "2026-12",
    employeeCode: "EMP-0191",
    fullName: "Praveen Kumar",
    department: "Customer Success",
    location: "Kandy Branch",
    workingDays: 21,
    presentDays: 19,
    lateDays: 2,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "09:04 AM",
    attendanceRate: 95.2,
  },
  {
    id: "ar-7",
    monthKey: "2026-11",
    employeeCode: "EMP-0225",
    fullName: "Dilshan Wickramasinghe",
    department: "Engineering",
    location: "Colombo HQ",
    workingDays: 20,
    presentDays: 19,
    lateDays: 1,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "08:55 AM",
    attendanceRate: 97.5,
  },
  {
    id: "ar-8",
    monthKey: "2026-11",
    employeeCode: "EMP-0158",
    fullName: "Hiruni Senanayake",
    department: "Growth",
    location: "Colombo HQ",
    workingDays: 20,
    presentDays: 18,
    lateDays: 1,
    absentDays: 1,
    holidaysExcluded: 2,
    avgCheckIn: "09:02 AM",
    attendanceRate: 92.5,
  },
  {
    id: "ar-9",
    monthKey: "2026-10",
    employeeCode: "EMP-0064",
    fullName: "Ruwan Wijesinghe",
    department: "Engineering",
    location: "Colombo HQ",
    workingDays: 21,
    presentDays: 21,
    lateDays: 0,
    absentDays: 0,
    holidaysExcluded: 2,
    avgCheckIn: "08:38 AM",
    attendanceRate: 100.0,
  },
]

export const employeeReportRows: EmployeeReportRow[] = [
  {
    id: "er-1",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2023-03-15",
    location: "Colombo HQ",
    attendanceDays: 418,
    leaveTakenDays: 14,
    payrollRuns: 21,
  },
  {
    id: "er-2",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "Product",
    jobTitle: "Product Designer",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2022-08-01",
    location: "Colombo HQ",
    attendanceDays: 562,
    leaveTakenDays: 19,
    payrollRuns: 28,
  },
  {
    id: "er-3",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    department: "Finance",
    jobTitle: "Payroll Specialist",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2021-11-10",
    location: "Colombo HQ",
    attendanceDays: 740,
    leaveTakenDays: 22,
    payrollRuns: 36,
  },
  {
    id: "er-4",
    employeeCode: "EMP-0203",
    fullName: "Dinesh Silva",
    department: "Operations",
    jobTitle: "Operations Coordinator",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2024-01-22",
    location: "Colombo HQ",
    attendanceDays: 214,
    leaveTakenDays: 9,
    payrollRuns: 11,
  },
  {
    id: "er-5",
    employeeCode: "EMP-0176",
    fullName: "Tharushi Fernando",
    department: "People Operations",
    jobTitle: "People Partner",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2023-06-05",
    location: "Colombo HQ",
    attendanceDays: 368,
    leaveTakenDays: 12,
    payrollRuns: 18,
  },
  {
    id: "er-6",
    employeeCode: "EMP-0191",
    fullName: "Praveen Kumar",
    department: "Customer Success",
    jobTitle: "Support Lead",
    employmentType: "Full-time",
    status: "Active",
    startDate: "2023-09-18",
    location: "Kandy Branch",
    attendanceDays: 304,
    leaveTakenDays: 11,
    payrollRuns: 15,
  },
  {
    id: "er-7",
    employeeCode: "EMP-0225",
    fullName: "Dilshan Wickramasinghe",
    department: "Engineering",
    jobTitle: "QA Engineer",
    employmentType: "Probation",
    status: "Active",
    startDate: "2026-09-01",
    location: "Colombo HQ",
    attendanceDays: 64,
    leaveTakenDays: 2,
    payrollRuns: 3,
  },
  {
    id: "er-8",
    employeeCode: "EMP-0102",
    fullName: "Malith Gunasekara",
    department: "Growth",
    jobTitle: "Growth Associate",
    employmentType: "Contract",
    status: "Inactive",
    startDate: "2022-04-12",
    location: "Colombo HQ",
    attendanceDays: 495,
    leaveTakenDays: 18,
    payrollRuns: 24,
  },
]

export const leaveReportRows: LeaveReportRow[] = [
  {
    id: "lr-1",
    monthKey: "2026-12",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    annualUsed: 2,
    casualUsed: 1,
    medicalUsed: 0,
    noPayUsed: 0,
    holidaysExcluded: 2,
    totalLeaveDays: 3,
    pendingCount: 1,
  },
  {
    id: "lr-2",
    monthKey: "2026-12",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "Product",
    annualUsed: 1,
    casualUsed: 1,
    medicalUsed: 0,
    noPayUsed: 0,
    holidaysExcluded: 2,
    totalLeaveDays: 2,
    pendingCount: 0,
  },
  {
    id: "lr-3",
    monthKey: "2026-12",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    department: "Finance",
    annualUsed: 0,
    casualUsed: 1,
    medicalUsed: 2,
    noPayUsed: 0,
    holidaysExcluded: 2,
    totalLeaveDays: 3,
    pendingCount: 1,
  },
  {
    id: "lr-4",
    monthKey: "2026-11",
    employeeCode: "EMP-0203",
    fullName: "Dinesh Silva",
    department: "Operations",
    annualUsed: 2,
    casualUsed: 0,
    medicalUsed: 1,
    noPayUsed: 1,
    holidaysExcluded: 2,
    totalLeaveDays: 4,
    pendingCount: 0,
  },
  {
    id: "lr-5",
    monthKey: "2026-11",
    employeeCode: "EMP-0191",
    fullName: "Praveen Kumar",
    department: "Customer Success",
    annualUsed: 1,
    casualUsed: 2,
    medicalUsed: 0,
    noPayUsed: 0,
    holidaysExcluded: 2,
    totalLeaveDays: 3,
    pendingCount: 1,
  },
  {
    id: "lr-6",
    monthKey: "2026-10",
    employeeCode: "EMP-0158",
    fullName: "Hiruni Senanayake",
    department: "Growth",
    annualUsed: 3,
    casualUsed: 1,
    medicalUsed: 0,
    noPayUsed: 0,
    holidaysExcluded: 2,
    totalLeaveDays: 4,
    pendingCount: 0,
  },
]

export const payrollReportRows: PayrollReportRow[] = [
  {
    id: "pr-1",
    monthKey: "2026-12",
    monthLabel: "December 2026",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    basicSalary: 285000,
    allowances: 35000,
    attendanceAdjustment: 0,
    deductions: 34200,
    grossSalary: 320000,
    netSalary: 285800,
    runStatus: "Approved",
  },
  {
    id: "pr-2",
    monthKey: "2026-12",
    monthLabel: "December 2026",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "Product",
    basicSalary: 245000,
    allowances: 28000,
    attendanceAdjustment: 0,
    deductions: 27400,
    grossSalary: 273000,
    netSalary: 245600,
    runStatus: "Approved",
  },
  {
    id: "pr-3",
    monthKey: "2026-12",
    monthLabel: "December 2026",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    department: "Finance",
    basicSalary: 210000,
    allowances: 24000,
    attendanceAdjustment: 0,
    deductions: 21800,
    grossSalary: 234000,
    netSalary: 212200,
    runStatus: "Approved",
  },
  {
    id: "pr-4",
    monthKey: "2026-11",
    monthLabel: "November 2026",
    employeeCode: "EMP-0203",
    fullName: "Dinesh Silva",
    department: "Operations",
    basicSalary: 165000,
    allowances: 18000,
    attendanceAdjustment: -7500,
    deductions: 14600,
    grossSalary: 175500,
    netSalary: 160900,
    runStatus: "Paid",
  },
  {
    id: "pr-5",
    monthKey: "2026-11",
    monthLabel: "November 2026",
    employeeCode: "EMP-0176",
    fullName: "Tharushi Fernando",
    department: "People Operations",
    basicSalary: 195000,
    allowances: 22000,
    attendanceAdjustment: 0,
    deductions: 18900,
    grossSalary: 217000,
    netSalary: 198100,
    runStatus: "Paid",
  },
  {
    id: "pr-6",
    monthKey: "2026-10",
    monthLabel: "October 2026",
    employeeCode: "EMP-0191",
    fullName: "Praveen Kumar",
    department: "Customer Success",
    basicSalary: 175000,
    allowances: 20000,
    attendanceAdjustment: 0,
    deductions: 16200,
    grossSalary: 195000,
    netSalary: 178800,
    runStatus: "Paid",
  },
]

export const initialExportHistory: ExportHistoryItem[] = [
  {
    id: "exp-1",
    fileName: "pulsehr-attendance-report-2026-12.csv",
    category: "attendance",
    format: "CSV",
    dateRangeLabel: "Dec 2026",
    departmentScope: "All Departments",
    generatedAt: "2026-12-06 09:42",
    generatedBy: "Amaya Karunaratne",
    rowCount: 248,
    status: "Completed",
  },
  {
    id: "exp-2",
    fileName: "pulsehr-payroll-summary-2026-11.xlsx",
    category: "payroll",
    format: "XLSX",
    dateRangeLabel: "Nov 2026",
    departmentScope: "All Departments",
    generatedAt: "2026-11-28 16:15",
    generatedBy: "Fathima Rizwan",
    rowCount: 246,
    status: "Completed",
  },
  {
    id: "exp-3",
    fileName: "pulsehr-leave-holiday-exclusion-q4.pdf",
    category: "leave",
    format: "PDF",
    dateRangeLabel: "Oct – Dec 2026",
    departmentScope: "Engineering",
    generatedAt: "2026-11-15 11:20",
    generatedBy: "Sanduni Ratnayake",
    rowCount: 86,
    status: "Completed",
  },
]

export function buildReportCsv(
  category: ReportCategory | "all",
  data: {
    attendance: AttendanceReportRow[]
    employees: EmployeeReportRow[]
    leave: LeaveReportRow[]
    payroll: PayrollReportRow[]
    monthly: MonthlyStatRecord[]
  }
): { csv: string; rowCount: number } {
  const escape = (val: string | number) => {
    const str = String(val)
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  if (category === "attendance") {
    const header = [
      "Month",
      "Employee Code",
      "Employee Name",
      "Department",
      "Location",
      "Working Days",
      "Present",
      "Late",
      "Absent",
      "Sri Lankan Holidays Excluded",
      "Avg Check-in",
      "Attendance %",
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
      r.holidaysExcluded,
      r.avgCheckIn,
      `${r.attendanceRate}%`,
    ])
    return {
      csv: [header, ...rows].map((row) => row.map(escape).join(",")).join("\n"),
      rowCount: rows.length,
    }
  }

  if (category === "employees") {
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
    const rows = data.employees.map((r) => [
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
      "Holidays Excluded",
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
      r.holidaysExcluded,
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
    "Holidays Excluded",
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
    m.holidayDaysExcluded,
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
