import { type EmployeeRole } from "@/lib/mock-employees"

export type SettingsSectionId =
  | "profile"
  | "notifications"
  | "company"
  | "users-roles"
  | "attendance"
  | "schedules"
  | "holidays"
  | "payroll"

export interface SettingsSectionMeta {
  id: SettingsSectionId
  label: string
  description: string
  allowedRoles: readonly EmployeeRole[]
}

export const settingsSections: SettingsSectionMeta[] = [
  {
    id: "profile",
    label: "Profile",
    description: "Personal contact details, emergency contact, and check-in PIN.",
    allowedRoles: ["Admin", "HR Manager", "Employee"],
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Email and in-app alerts for attendance, leave, and payslips.",
    allowedRoles: ["Admin", "HR Manager", "Employee"],
  },
  {
    id: "company",
    label: "Company Info",
    description: "Organization identity, registration details, and Sri Lankan HQ.",
    allowedRoles: ["Admin"],
  },
  {
    id: "users-roles",
    label: "Users & Roles",
    description: "Role assignments, permission scopes, and account status.",
    allowedRoles: ["Admin"],
  },
  {
    id: "attendance",
    label: "Attendance Rules",
    description: "Consent-first face verification, PIN fallback, and grace periods.",
    allowedRoles: ["Admin", "HR Manager"],
  },
  {
    id: "schedules",
    label: "Work Schedules",
    description: "Standard shift hours, working days, and branch templates.",
    allowedRoles: ["Admin", "HR Manager"],
  },
  {
    id: "holidays",
    label: "Holiday Settings",
    description: "Sri Lankan statutory calendar and absence exclusion rules.",
    allowedRoles: ["Admin", "HR Manager"],
  },
  {
    id: "payroll",
    label: "Payroll Config",
    description: "Pay cycle, EPF/ETF rates, currency, and payslip defaults.",
    allowedRoles: ["Admin", "HR Manager"],
  },
]

export interface CompanyInfoSettings {
  companyName: string
  legalName: string
  registrationNo: string
  taxId: string
  industry: string
  timezone: string
  currency: string
  primaryLocation: string
  address: string
  supportEmail: string
  supportPhone: string
}

export interface ProfileSettings {
  employeeCode: string
  fullName: string
  email: string
  phone: string
  department: string
  jobTitle: string
  location: string
  emergencyContactName: string
  emergencyContactPhone: string
  pinConfigured: boolean
  faceConsentEnabled: boolean
}

export interface ManagedUserRoleRow {
  id: string
  employeeCode: string
  fullName: string
  email: string
  department: string
  role: EmployeeRole
  assignedScope: string
  status: "Active" | "Inactive"
  lastActive: string
}

export interface AttendancePolicySettings {
  faceVerificationEnabled: boolean
  requireExplicitConsent: boolean
  pinFallbackAlwaysAvailable: boolean
  graceMinutes: number
  halfDayThresholdHours: number
  autoCheckoutReminder: boolean
  excludeBiometricsFromReports: boolean
}

export interface WorkScheduleItem {
  id: string
  name: string
  location: string
  workDays: string
  startTime: string
  endTime: string
  breakMinutes: number
  status: "Active" | "Inactive"
}

export interface HolidayPolicySettings {
  countryCalendar: string
  excludePublicHolidaysFromAbsence: boolean
  excludePoyaDaysFromAbsence: boolean
  excludeCompanyHolidaysFromAbsence: boolean
  autoSyncAnnualCalendar: boolean
  defaultScope: string
}

export interface PayrollConfigSettings {
  payCycle: "Monthly" | "Bi-weekly"
  payDayOfMonth: number
  currency: string
  epfEmployeeRate: number
  epfEmployerRate: number
  etfEmployerRate: number
  autoDeductNoPayLeave: boolean
  includeAttendanceAdjustments: boolean
  retainHistoryOnDeactivation: boolean
}

export interface NotificationPreferences {
  attendanceReminders: boolean
  leaveApprovalAlerts: boolean
  holidayCalendarUpdates: boolean
  payslipIssuedAlerts: boolean
  weeklyDigestEmail: boolean
  inAppAlerts: boolean
}

export const initialCompanyInfo: CompanyInfoSettings = {
  companyName: "PulseHR Lanka (Pvt) Ltd",
  legalName: "PulseHR Workforce Solutions (Private) Limited",
  registrationNo: "PV 00248190",
  taxId: "TIN-114892045",
  industry: "Enterprise Software & People Operations",
  timezone: "Asia/Colombo (UTC+05:30)",
  currency: "LKR (Sri Lankan Rupee)",
  primaryLocation: "Colombo HQ",
  address: "Level 14, World Trade Center, West Tower, Colombo 01",
  supportEmail: "people-ops@pulsehr.lk",
  supportPhone: "+94 11 248 9000",
}

export const roleProfilePresets: Record<EmployeeRole, ProfileSettings> = {
  Admin: {
    employeeCode: "EMP-0001",
    fullName: "Sanduni Ratnayake",
    email: "sanduni.r@pulsehr.lk",
    phone: "+94 77 102 4400",
    department: "People Operations",
    jobTitle: "Head of People & Admin",
    location: "Colombo HQ",
    emergencyContactName: "Nalin Ratnayake",
    emergencyContactPhone: "+94 77 310 8821",
    pinConfigured: true,
    faceConsentEnabled: true,
  },
  "HR Manager": {
    employeeCode: "EMP-0042",
    fullName: "Amaya Karunaratne",
    email: "amaya.k@pulsehr.lk",
    phone: "+94 71 445 2190",
    department: "People Operations",
    jobTitle: "HR Manager",
    location: "Colombo HQ",
    emergencyContactName: "Chaminda Karunaratne",
    emergencyContactPhone: "+94 71 908 1122",
    pinConfigured: true,
    faceConsentEnabled: true,
  },
  Employee: {
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    email: "nadeesha.perera@pulsehr.lk",
    phone: "+94 77 241 8890",
    department: "Engineering",
    jobTitle: "Senior Software Engineer",
    location: "Colombo HQ",
    emergencyContactName: "Saman Perera",
    emergencyContactPhone: "+94 77 512 9044",
    pinConfigured: true,
    faceConsentEnabled: false,
  },
}

export const initialManagedUsers: ManagedUserRoleRow[] = [
  {
    id: "usr-1",
    employeeCode: "EMP-0001",
    fullName: "Sanduni Ratnayake",
    email: "sanduni.r@pulsehr.lk",
    department: "People Operations",
    role: "Admin",
    assignedScope: "Full organization & permissions",
    status: "Active",
    lastActive: "2026-12-06 09:15",
  },
  {
    id: "usr-2",
    employeeCode: "EMP-0042",
    fullName: "Amaya Karunaratne",
    email: "amaya.k@pulsehr.lk",
    department: "People Operations",
    role: "HR Manager",
    assignedScope: "Engineering, Product, Operations, Customer Success",
    status: "Active",
    lastActive: "2026-12-06 09:40",
  },
  {
    id: "usr-3",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    email: "fathima.rizwan@pulsehr.lk",
    department: "Finance",
    role: "HR Manager",
    assignedScope: "Finance & Payroll runs",
    status: "Active",
    lastActive: "2026-12-06 08:55",
  },
  {
    id: "usr-4",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    email: "nadeesha.perera@pulsehr.lk",
    department: "Engineering",
    role: "Employee",
    assignedScope: "Self-service only",
    status: "Active",
    lastActive: "2026-12-06 08:52",
  },
  {
    id: "usr-5",
    employeeCode: "EMP-0102",
    fullName: "Malith Gunasekara",
    email: "malith.g@pulsehr.lk",
    department: "Growth",
    role: "Employee",
    assignedScope: "Self-service only (history retained)",
    status: "Inactive",
    lastActive: "2026-10-31 17:30",
  },
]

export const initialAttendancePolicy: AttendancePolicySettings = {
  faceVerificationEnabled: true,
  requireExplicitConsent: true,
  pinFallbackAlwaysAvailable: true,
  graceMinutes: 15,
  halfDayThresholdHours: 4,
  autoCheckoutReminder: true,
  excludeBiometricsFromReports: true,
}

export const initialWorkSchedules: WorkScheduleItem[] = [
  {
    id: "sch-1",
    name: "Colombo HQ Standard Shift",
    location: "Colombo HQ",
    workDays: "Mon – Fri",
    startTime: "08:45",
    endTime: "17:30",
    breakMinutes: 45,
    status: "Active",
  },
  {
    id: "sch-2",
    name: "Kandy Support Operations",
    location: "Kandy Branch",
    workDays: "Mon – Fri",
    startTime: "09:00",
    endTime: "18:00",
    breakMinutes: 60,
    status: "Active",
  },
  {
    id: "sch-3",
    name: "Weekend On-Call Roster",
    location: "Remote / Hybrid",
    workDays: "Sat – Sun (Rotating)",
    startTime: "09:00",
    endTime: "14:00",
    breakMinutes: 30,
    status: "Inactive",
  },
]

export const initialHolidayPolicy: HolidayPolicySettings = {
  countryCalendar: "Sri Lanka Statutory & Poya Calendar",
  excludePublicHolidaysFromAbsence: true,
  excludePoyaDaysFromAbsence: true,
  excludeCompanyHolidaysFromAbsence: true,
  autoSyncAnnualCalendar: true,
  defaultScope: "All Staff",
}

export const initialPayrollConfig: PayrollConfigSettings = {
  payCycle: "Monthly",
  payDayOfMonth: 28,
  currency: "LKR",
  epfEmployeeRate: 8,
  epfEmployerRate: 12,
  etfEmployerRate: 3,
  autoDeductNoPayLeave: true,
  includeAttendanceAdjustments: true,
  retainHistoryOnDeactivation: true,
}

export const initialNotifications: NotificationPreferences = {
  attendanceReminders: true,
  leaveApprovalAlerts: true,
  holidayCalendarUpdates: true,
  payslipIssuedAlerts: true,
  weeklyDigestEmail: false,
  inAppAlerts: true,
}
