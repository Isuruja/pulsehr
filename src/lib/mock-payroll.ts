import { type Department, type EmployeeRole, type EmployeeStatus } from "@/lib/mock-employees"

export type PayrollRunStatus = "Paid" | "Approved" | "Draft"
export type PayslipStatus = "Issued" | "Pending" | "Draft"
export type PaymentMethod = "Bank Transfer" | "Cheque"

export interface AllowanceItem {
  label: string
  amount: number
}

export interface DeductionItem {
  label: string
  amount: number
}

export interface AttendanceAdjustment {
  presentDays: number
  paidLeaveDays: number
  holidayDaysExcluded: number
  unpaidAbsenceDays: number
  lateArrivals: number
  adjustmentAmount: number
  note: string
}

export interface EmployeePayrollRecord {
  id: string
  runId: string
  employeeId: string
  employeeCode: string
  fullName: string
  department: Department
  jobTitle: string
  employeeStatus: EmployeeStatus
  bankName: string
  bankAccountMasked: string
  paymentMethod: PaymentMethod
  basicSalary: number
  allowances: AllowanceItem[]
  allowancesTotal: number
  attendanceAdjustment: AttendanceAdjustment
  deductions: DeductionItem[]
  deductionsTotal: number
  grossSalary: number
  netSalary: number
  payslipStatus: PayslipStatus
}

export interface PayrollRunSummary {
  id: string
  monthLabel: string
  shortMonth: string
  periodRange: string
  payDate: string
  status: PayrollRunStatus
  headcount: number
  workingDays: number
  holidayCount: number
  totalBasic: number
  totalAllowances: number
  totalAttendanceAdjustments: number
  totalDeductions: number
  totalGross: number
  totalNet: number
  notes: string
}

export function formatLkr(amount: number): string {
  const abs = Math.abs(amount)
  const formatted = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs)
  return amount < 0 ? `-LKR ${formatted}` : `LKR ${formatted}`
}

export function formatLkrCompact(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) {
    return `LKR ${(amount / 1_000_000).toFixed(2)}M`
  }
  return `LKR ${Math.round(amount / 1_000)}K`
}

export const payrollRolePersonas: Record<
  EmployeeRole,
  { employeeId: string; fullName: string; title: string }
> = {
  Admin: {
    employeeId: "emp-6",
    fullName: "Ruwan Wijesinghe",
    title: "VP of Engineering",
  },
  "HR Manager": {
    employeeId: "emp-2",
    fullName: "Kasun Jayawardena",
    title: "People Operations Lead",
  },
  Employee: {
    employeeId: "emp-1",
    fullName: "Nadeesha Perera",
    title: "Senior Software Engineer",
  },
}

export const initialPayrollRuns: PayrollRunSummary[] = [
  {
    id: "run-2026-12",
    monthLabel: "December 2026",
    shortMonth: "Dec",
    periodRange: "Dec 01 – Dec 31, 2026",
    payDate: "2026-12-28",
    status: "Approved",
    headcount: 8,
    workingDays: 21,
    holidayCount: 2,
    totalBasic: 1940000,
    totalAllowances: 357000,
    totalAttendanceAdjustments: -18500,
    totalDeductions: 274200,
    totalGross: 2278500,
    totalNet: 2004300,
    notes: "Unduvap Full Moon Poya & Christmas Day excluded from absence.",
  },
  {
    id: "run-2026-11",
    monthLabel: "November 2026",
    shortMonth: "Nov",
    periodRange: "Nov 01 – Nov 30, 2026",
    payDate: "2026-11-27",
    status: "Paid",
    headcount: 8,
    workingDays: 20,
    holidayCount: 2,
    totalBasic: 1940000,
    totalAllowances: 342000,
    totalAttendanceAdjustments: -9200,
    totalDeductions: 271800,
    totalGross: 2272800,
    totalNet: 2001000,
    notes: "Deepavali & Il Full Moon Poya excluded. All bank transfers settled.",
  },
  {
    id: "run-2026-10",
    monthLabel: "October 2026",
    shortMonth: "Oct",
    periodRange: "Oct 01 – Oct 31, 2026",
    payDate: "2026-10-28",
    status: "Paid",
    headcount: 8,
    workingDays: 21,
    holidayCount: 1,
    totalBasic: 1910000,
    totalAllowances: 335000,
    totalAttendanceAdjustments: -12000,
    totalDeductions: 266500,
    totalGross: 2233000,
    totalNet: 1966500,
    notes: "Includes historical record for deactivated staff prior to offboarding.",
  },
  {
    id: "run-2026-09",
    monthLabel: "September 2026",
    shortMonth: "Sep",
    periodRange: "Sep 01 – Sep 30, 2026",
    payDate: "2026-09-28",
    status: "Paid",
    headcount: 7,
    workingDays: 21,
    holidayCount: 2,
    totalBasic: 1765000,
    totalAllowances: 310000,
    totalAttendanceAdjustments: -6500,
    totalDeductions: 245000,
    totalGross: 2068500,
    totalNet: 1823500,
    notes: "Binara Full Moon Poya & Milad-Un-Nabi excluded from absence.",
  },
  {
    id: "run-2026-08",
    monthLabel: "August 2026",
    shortMonth: "Aug",
    periodRange: "Aug 01 – Aug 31, 2026",
    payDate: "2026-08-28",
    status: "Paid",
    headcount: 7,
    workingDays: 20,
    holidayCount: 1,
    totalBasic: 1765000,
    totalAllowances: 305000,
    totalAttendanceAdjustments: 4000,
    totalDeductions: 246100,
    totalGross: 2074000,
    totalNet: 1827900,
    notes: "Includes approved weekend release overtime for Engineering.",
  },
  {
    id: "run-2026-07",
    monthLabel: "July 2026",
    shortMonth: "Jul",
    periodRange: "Jul 01 – Jul 31, 2026",
    payDate: "2026-07-29",
    status: "Paid",
    headcount: 7,
    workingDays: 22,
    holidayCount: 1,
    totalBasic: 1740000,
    totalAllowances: 298000,
    totalAttendanceAdjustments: -8000,
    totalDeductions: 241200,
    totalGross: 2030000,
    totalNet: 1788800,
    notes: "Esala Full Moon Poya excluded from absence.",
  },
]

export const initialEmployeePayrollRecords: EmployeePayrollRecord[] = [
  {
    id: "pay-2026-12-emp-1",
    runId: "run-2026-12",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    employeeStatus: "Active",
    bankName: "Commercial Bank",
    bankAccountMasked: "•••• 4821",
    paymentMethod: "Bank Transfer",
    basicSalary: 320000,
    allowances: [
      { label: "Transport Allowance", amount: 25000 },
      { label: "Internet & WFH Stipend", amount: 12000 },
      { label: "On-Call Allowance", amount: 18000 },
    ],
    allowancesTotal: 55000,
    attendanceAdjustment: {
      presentDays: 19,
      paidLeaveDays: 2,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "Full attendance (2 approved annual leave days, 2 holidays excluded)",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 25600 },
      { label: "APIT Income Tax", amount: 28400 },
    ],
    deductionsTotal: 54000,
    grossSalary: 375000,
    netSalary: 321000,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-12-emp-2",
    runId: "run-2026-12",
    employeeId: "emp-2",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "People Operations",
    jobTitle: "HR Manager",
    employeeStatus: "Active",
    bankName: "Sampath Bank",
    bankAccountMasked: "•••• 1934",
    paymentMethod: "Bank Transfer",
    basicSalary: 260000,
    allowances: [
      { label: "Transport Allowance", amount: 25000 },
      { label: "Meal & Phone Allowance", amount: 15000 },
    ],
    allowancesTotal: 40000,
    attendanceAdjustment: {
      presentDays: 20,
      paidLeaveDays: 1,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 1,
      adjustmentAmount: 0,
      note: "Within grace period; no deduction applied",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 20800 },
      { label: "APIT Income Tax", amount: 16200 },
    ],
    deductionsTotal: 37000,
    grossSalary: 300000,
    netSalary: 263000,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-12-emp-3",
    runId: "run-2026-12",
    employeeId: "emp-3",
    employeeCode: "EMP-0174",
    fullName: "Tharushi Fernando",
    department: "Product",
    jobTitle: "Product Designer",
    employeeStatus: "Active",
    bankName: "Hatton National Bank",
    bankAccountMasked: "•••• 7710",
    paymentMethod: "Bank Transfer",
    basicSalary: 235000,
    allowances: [
      { label: "Transport Allowance", amount: 20000 },
      { label: "Internet & WFH Stipend", amount: 12000 },
      { label: "Design Tools Stipend", amount: 8000 },
    ],
    allowancesTotal: 40000,
    attendanceAdjustment: {
      presentDays: 18,
      paidLeaveDays: 2,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 1,
      lateArrivals: 0,
      adjustmentAmount: -8500,
      note: "1 unpaid absence day (Dec 14); Poya & Christmas excluded",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 18800 },
      { label: "APIT Income Tax", amount: 11200 },
    ],
    deductionsTotal: 30000,
    grossSalary: 266500,
    netSalary: 236500,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-12-emp-4",
    runId: "run-2026-12",
    employeeId: "emp-4",
    employeeCode: "EMP-0118",
    fullName: "Dilshan Silva",
    department: "Finance",
    jobTitle: "Payroll & Finance Lead",
    employeeStatus: "Active",
    bankName: "Nations Trust Bank",
    bankAccountMasked: "•••• 6042",
    paymentMethod: "Bank Transfer",
    basicSalary: 275000,
    allowances: [
      { label: "Transport Allowance", amount: 25000 },
      { label: "Professional Membership", amount: 15000 },
    ],
    allowancesTotal: 40000,
    attendanceAdjustment: {
      presentDays: 21,
      paidLeaveDays: 0,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "100% attendance across 21 working days",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 22000 },
      { label: "APIT Income Tax", amount: 18500 },
      { label: "Staff Welfare Fund", amount: 1500 },
    ],
    deductionsTotal: 42000,
    grossSalary: 315000,
    netSalary: 273000,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-12-emp-5",
    runId: "run-2026-12",
    employeeId: "emp-5",
    employeeCode: "EMP-0205",
    fullName: "Malini Wickramasinghe",
    department: "Customer Success",
    jobTitle: "Customer Success Specialist",
    employeeStatus: "Active",
    bankName: "Bank of Ceylon",
    bankAccountMasked: "•••• 3319",
    paymentMethod: "Bank Transfer",
    basicSalary: 165000,
    allowances: [
      { label: "Transport Allowance", amount: 18000 },
      { label: "Shift & Meal Allowance", amount: 14000 },
    ],
    allowancesTotal: 32000,
    attendanceAdjustment: {
      presentDays: 19,
      paidLeaveDays: 1,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 1,
      lateArrivals: 2,
      adjustmentAmount: -10000,
      note: "1 unpaid day & 2 late arrivals beyond grace threshold",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 13200 },
      { label: "APIT Income Tax", amount: 3800 },
    ],
    deductionsTotal: 17000,
    grossSalary: 187000,
    netSalary: 170000,
    payslipStatus: "Pending",
  },
  {
    id: "pay-2026-12-emp-6",
    runId: "run-2026-12",
    employeeId: "emp-6",
    employeeCode: "EMP-0041",
    fullName: "Ruwan Wijesinghe",
    department: "Engineering",
    jobTitle: "VP of Engineering",
    employeeStatus: "Active",
    bankName: "Commercial Bank",
    bankAccountMasked: "•••• 9005",
    paymentMethod: "Bank Transfer",
    basicSalary: 420000,
    allowances: [
      { label: "Executive Transport", amount: 55000 },
      { label: "Communication Stipend", amount: 20000 },
    ],
    allowancesTotal: 75000,
    attendanceAdjustment: {
      presentDays: 20,
      paidLeaveDays: 1,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "No adjustments; 1 approved personal leave day",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 33600 },
      { label: "APIT Income Tax", amount: 42800 },
    ],
    deductionsTotal: 76400,
    grossSalary: 495000,
    netSalary: 418600,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-12-emp-7",
    runId: "run-2026-12",
    employeeId: "emp-7",
    employeeCode: "EMP-0219",
    fullName: "Sachini Gunasekara",
    department: "Operations",
    jobTitle: "Operations Coordinator",
    employeeStatus: "Active",
    bankName: "DFCC Bank",
    bankAccountMasked: "•••• 5512",
    paymentMethod: "Bank Transfer",
    basicSalary: 155000,
    allowances: [
      { label: "Transport Allowance", amount: 20000 },
      { label: "Meal Allowance", amount: 15000 },
    ],
    allowancesTotal: 35000,
    attendanceAdjustment: {
      presentDays: 21,
      paidLeaveDays: 0,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "Full attendance",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 12400 },
      { label: "APIT Income Tax", amount: 2400 },
    ],
    deductionsTotal: 14800,
    grossSalary: 190000,
    netSalary: 175200,
    payslipStatus: "Draft",
  },
  {
    id: "pay-2026-12-emp-8",
    runId: "run-2026-12",
    employeeId: "emp-8",
    employeeCode: "EMP-0160",
    fullName: "Chathura Bandara",
    department: "Growth",
    jobTitle: "Growth Marketing Lead",
    employeeStatus: "Inactive",
    bankName: "Seylan Bank",
    bankAccountMasked: "•••• 8240",
    paymentMethod: "Cheque",
    basicSalary: 110000,
    allowances: [
      { label: "Pro-rated Transport", amount: 15000 },
      { label: "Final Leave Encashment", amount: 25000 },
    ],
    allowancesTotal: 40000,
    attendanceAdjustment: {
      presentDays: 10,
      paidLeaveDays: 0,
      holidayDaysExcluded: 1,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "Deactivated staff; final settlement preserved in payroll history",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 3000 },
    ],
    deductionsTotal: 3000,
    grossSalary: 150000,
    netSalary: 147000,
    payslipStatus: "Pending",
  },
  // November 2026 sample records for switching historical runs
  {
    id: "pay-2026-11-emp-1",
    runId: "run-2026-11",
    employeeId: "emp-1",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    employeeStatus: "Active",
    bankName: "Commercial Bank",
    bankAccountMasked: "•••• 4821",
    paymentMethod: "Bank Transfer",
    basicSalary: 320000,
    allowances: [
      { label: "Transport Allowance", amount: 25000 },
      { label: "Internet & WFH Stipend", amount: 12000 },
    ],
    allowancesTotal: 37000,
    attendanceAdjustment: {
      presentDays: 20,
      paidLeaveDays: 0,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "Full attendance (Deepavali & Il Poya excluded)",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 25600 },
      { label: "APIT Income Tax", amount: 26800 },
    ],
    deductionsTotal: 52400,
    grossSalary: 357000,
    netSalary: 304600,
    payslipStatus: "Issued",
  },
  {
    id: "pay-2026-11-emp-2",
    runId: "run-2026-11",
    employeeId: "emp-2",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    department: "People Operations",
    jobTitle: "HR Manager",
    employeeStatus: "Active",
    bankName: "Sampath Bank",
    bankAccountMasked: "•••• 1934",
    paymentMethod: "Bank Transfer",
    basicSalary: 260000,
    allowances: [
      { label: "Transport Allowance", amount: 25000 },
      { label: "Meal & Phone Allowance", amount: 15000 },
    ],
    allowancesTotal: 40000,
    attendanceAdjustment: {
      presentDays: 19,
      paidLeaveDays: 1,
      holidayDaysExcluded: 2,
      unpaidAbsenceDays: 0,
      lateArrivals: 0,
      adjustmentAmount: 0,
      note: "1 approved casual leave day",
    },
    deductions: [
      { label: "EPF (Employee 8%)", amount: 20800 },
      { label: "APIT Income Tax", amount: 16200 },
    ],
    deductionsTotal: 37000,
    grossSalary: 300000,
    netSalary: 263000,
    payslipStatus: "Issued",
  },
]
