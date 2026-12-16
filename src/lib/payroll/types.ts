import type { Holiday } from "@/lib/mock-holidays"
import type {
  ApprovedLeaveSpan,
  AttendanceEmployee,
  AttendanceRecordItem,
  WorkSchedule,
} from "@/lib/attendance/types"

export type PayrollRunStatus = "Draft" | "Approved" | "Paid"
export type PayslipStatus = "Draft" | "Pending" | "Issued"
export type PaymentMethod = "Bank Transfer" | "Cheque"
export type UnpaidAbsenceDeductionMode =
  | "prorated_basic"
  | "prorated_basic_and_allowances"
  | "none"

export interface PayrollLineItem {
  label: string
  amount: number
}

export interface PayrollPolicy {
  payCycle: "Monthly"
  payDayOfMonth: number
  currency: string
  epfEmployeeRate: number
  epfEmployerRate: number
  etfEmployerRate: number
  epfIncludeAllowances: boolean
  autoDeductNoPayLeave: boolean
  includeAttendanceAdjustments: boolean
  unpaidAbsenceDeductionMode: UnpaidAbsenceDeductionMode
  lateDeductionEnabled: boolean
  lateThresholdCount: number
  latePenaltyAmount: number
  overtimeEnabled: boolean
  overtimeRateMultiplier: number
  standardDailyHours: number
  retainHistoryOnDeactivation: boolean
}

export const DEFAULT_PAYROLL_POLICY: PayrollPolicy = {
  payCycle: "Monthly",
  payDayOfMonth: 28,
  currency: "LKR",
  epfEmployeeRate: 8.0,
  epfEmployerRate: 12.0,
  etfEmployerRate: 3.0,
  epfIncludeAllowances: false,
  autoDeductNoPayLeave: true,
  includeAttendanceAdjustments: true,
  unpaidAbsenceDeductionMode: "prorated_basic",
  lateDeductionEnabled: false,
  lateThresholdCount: 3,
  latePenaltyAmount: 0,
  overtimeEnabled: false,
  overtimeRateMultiplier: 1.5,
  standardDailyHours: 8,
  retainHistoryOnDeactivation: true,
}

export interface EmployeeSalaryStructure {
  id: string
  employeeId: string
  currency: string
  basicSalary: number
  allowances: PayrollLineItem[]
  fixedDeductions: PayrollLineItem[]
  bankName: string | null
  bankAccountMasked: string | null
  paymentMethod: PaymentMethod
  epfApplicable: boolean
  etfApplicable: boolean
  effectiveFrom: string
  effectiveTo: string | null
  status: "Active" | "Inactive"
}

export interface PayrollEmployeeProfile
  extends Omit<AttendanceEmployee, "pinConfigured" | "faceConsentGiven"> {
  jobTitle: string
  salaryStructure: EmployeeSalaryStructure | null
}

export interface LeavePolicyInfo {
  leaveType: string
  isPaid: boolean
}

export interface AttendanceAdjustment {
  presentDays: number
  paidLeaveDays: number
  holidayDaysExcluded: number
  unpaidAbsenceDays: number
  lateArrivals: number
  overtimeHours: number
  overtimeAmount: number
  adjustmentAmount: number
  note: string
}

export interface EmployeePayrollRecord {
  id: string
  runId: string
  employeeId: string
  salaryStructureId: string | null
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  employeeStatus: "Active" | "Inactive"
  bankName: string
  bankAccountMasked: string
  paymentMethod: PaymentMethod
  basicSalary: number
  allowances: PayrollLineItem[]
  allowancesTotal: number
  attendanceAdjustment: AttendanceAdjustment
  deductions: PayrollLineItem[]
  deductionsTotal: number
  epfEmployeeAmount: number
  epfEmployerAmount: number
  etfEmployerAmount: number
  grossSalary: number
  netSalary: number
  payslipStatus: PayslipStatus
  issuedAt: string | null
}

export interface PayrollRunSummary {
  id: string
  runCode: string
  monthLabel: string
  shortMonth: string
  periodStart: string
  periodEnd: string
  periodRange: string
  payDate: string
  status: PayrollRunStatus
  headcount: number
  workingDays: number
  holidayCount: number
  totalBasic: number
  totalAllowances: number
  totalOvertime: number
  totalAttendanceAdjustments: number
  totalDeductions: number
  totalGross: number
  totalNet: number
  notes: string
  policySnapshot: Partial<PayrollPolicy> | null
  approvedBy: string | null
  approvedAt: string | null
  paidAt: string | null
}

export interface PayrollWorkspaceData {
  actorRole: "Admin" | "HR Manager"
  canEditCompanyPolicy: boolean
  canManagePayroll: boolean
  policy: PayrollPolicy
  runs: PayrollRunSummary[]
  records: EmployeePayrollRecord[]
  employees: PayrollEmployeeProfile[]
}

export interface MonthlyCalculationInput {
  periodStart: string
  periodEnd: string
  todayIso: string
  policy: PayrollPolicy
  employees: PayrollEmployeeProfile[]
  schedules: WorkSchedule[]
  holidays: Holiday[]
  approvedLeaves: ApprovedLeaveSpan[]
  leavePolicies: LeavePolicyInfo[]
  attendanceRecords: AttendanceRecordItem[]
  overtimeHoursByEmployeeId?: Record<string, number>
}

export interface ComputedEmployeePayroll {
  employeeId: string
  salaryStructureId: string
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  employeeStatus: "Active" | "Inactive"
  bankName: string | null
  bankAccountMasked: string | null
  paymentMethod: PaymentMethod
  basicSalary: number
  allowances: PayrollLineItem[]
  allowancesTotal: number
  presentDays: number
  paidLeaveDays: number
  holidayDaysExcluded: number
  unpaidAbsenceDays: number
  lateArrivals: number
  overtimeHours: number
  overtimeAmount: number
  attendanceAdjustmentAmount: number
  attendanceAdjustmentNote: string
  deductions: PayrollLineItem[]
  deductionsTotal: number
  epfEmployeeAmount: number
  epfEmployerAmount: number
  etfEmployerAmount: number
  grossSalary: number
  netSalary: number
}

export interface ComputedPayrollRun {
  workingDays: number
  holidayCount: number
  headcount: number
  totalBasic: number
  totalAllowances: number
  totalOvertime: number
  totalAttendanceAdjustments: number
  totalDeductions: number
  totalGross: number
  totalNet: number
  records: ComputedEmployeePayroll[]
}
