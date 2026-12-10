export type EmployeeStatus = "Active" | "Inactive"

export type EmployeeRole = "Admin" | "HR Manager" | "Employee"

export type EmploymentType = "Full-time" | "Contract" | "Probation"

export const departments = [
  "Engineering",
  "Product",
  "Finance",
  "Operations",
  "People Operations",
  "Customer Success",
  "Growth",
] as const

export type Department = (typeof departments)[number]

export const employeeRoles: readonly EmployeeRole[] = [
  "Admin",
  "HR Manager",
  "Employee",
] as const

export const employmentTypes: readonly EmploymentType[] = [
  "Full-time",
  "Contract",
  "Probation",
] as const

export interface Employee {
  id: string
  profileId?: string | null
  managerId?: string | null
  employeeCode: string
  fullName: string
  email: string
  phone: string
  department: string
  role: EmployeeRole
  jobTitle: string
  status: EmployeeStatus
  startDate: string
  location: string
  manager: string
  employmentType: EmploymentType
  notes?: string
  deactivatedAt?: string
  historySummary: {
    attendanceDays: number
    leaveTakenDays: number
    payrollRuns: number
  }
}

export const initialEmployees: Employee[] = [
  {
    id: "emp-1",
    employeeCode: "EMP-0142",
    fullName: "Nadeesha Perera",
    email: "nadeesha.perera@pulsehr.lk",
    phone: "+94 77 241 8890",
    department: "Engineering",
    role: "Employee",
    jobTitle: "Senior Software Engineer",
    status: "Active",
    startDate: "2023-03-15",
    location: "Colombo HQ",
    manager: "Ruwan Wijesinghe",
    employmentType: "Full-time",
    notes: "Leads core platform APIs and onboarding mentorship.",
    historySummary: {
      attendanceDays: 418,
      leaveTakenDays: 14,
      payrollRuns: 21,
    },
  },
  {
    id: "emp-2",
    employeeCode: "EMP-0089",
    fullName: "Kasun Jayawardena",
    email: "kasun.j@pulsehr.lk",
    phone: "+94 71 804 3312",
    department: "Product",
    role: "Employee",
    jobTitle: "Product Designer",
    status: "Active",
    startDate: "2022-08-01",
    location: "Colombo HQ",
    manager: "Anushka De Silva",
    employmentType: "Full-time",
    historySummary: {
      attendanceDays: 562,
      leaveTakenDays: 19,
      payrollRuns: 28,
    },
  },
  {
    id: "emp-3",
    employeeCode: "EMP-0114",
    fullName: "Fathima Rizwan",
    email: "fathima.rizwan@pulsehr.lk",
    phone: "+94 77 512 9044",
    department: "Finance",
    role: "HR Manager",
    jobTitle: "Payroll Specialist",
    status: "Active",
    startDate: "2022-11-10",
    location: "Colombo HQ",
    manager: "Sanduni Ratnayake",
    employmentType: "Full-time",
    notes: "Manages monthly payroll runs and EPF/ETF reconciliations.",
    historySummary: {
      attendanceDays: 504,
      leaveTakenDays: 11,
      payrollRuns: 25,
    },
  },
  {
    id: "emp-4",
    employeeCode: "EMP-0203",
    fullName: "Dinesh Silva",
    email: "dinesh.silva@pulsehr.lk",
    phone: "+94 76 390 1120",
    department: "Operations",
    role: "Employee",
    jobTitle: "Operations Coordinator",
    status: "Active",
    startDate: "2024-02-12",
    location: "Kandy Branch",
    manager: "Chathura Bandara",
    employmentType: "Full-time",
    historySummary: {
      attendanceDays: 196,
      leaveTakenDays: 6,
      payrollRuns: 10,
    },
  },
  {
    id: "emp-5",
    employeeCode: "EMP-0176",
    fullName: "Tharushi Fernando",
    email: "tharushi.f@pulsehr.lk",
    phone: "+94 77 689 4401",
    department: "People Operations",
    role: "HR Manager",
    jobTitle: "People Partner",
    status: "Active",
    startDate: "2023-09-04",
    location: "Colombo HQ",
    manager: "Sanduni Ratnayake",
    employmentType: "Full-time",
    notes: "Handles Sri Lankan holiday calendar updates and leave approvals.",
    historySummary: {
      attendanceDays: 298,
      leaveTakenDays: 9,
      payrollRuns: 15,
    },
  },
  {
    id: "emp-6",
    employeeCode: "EMP-0191",
    fullName: "Praveen Kumar",
    email: "praveen.kumar@pulsehr.lk",
    phone: "+94 72 441 7782",
    department: "Customer Success",
    role: "Employee",
    jobTitle: "Support Lead",
    status: "Active",
    startDate: "2024-01-08",
    location: "Colombo HQ",
    manager: "Anushka De Silva",
    employmentType: "Full-time",
    historySummary: {
      attendanceDays: 221,
      leaveTakenDays: 7,
      payrollRuns: 11,
    },
  },
  {
    id: "emp-7",
    employeeCode: "EMP-0225",
    fullName: "Dilshan Wickramasinghe",
    email: "dilshan.w@pulsehr.lk",
    phone: "+94 77 902 6514",
    department: "Engineering",
    role: "Employee",
    jobTitle: "QA Engineer",
    status: "Active",
    startDate: "2025-09-15",
    location: "Colombo HQ",
    manager: "Nadeesha Perera",
    employmentType: "Probation",
    historySummary: {
      attendanceDays: 58,
      leaveTakenDays: 1,
      payrollRuns: 3,
    },
  },
  {
    id: "emp-8",
    employeeCode: "EMP-0158",
    fullName: "Hiruni Senanayake",
    email: "hiruni.s@pulsehr.lk",
    phone: "+94 75 318 2209",
    department: "Growth",
    role: "Employee",
    jobTitle: "Marketing Analyst",
    status: "Active",
    startDate: "2023-06-19",
    location: "Remote",
    manager: "Anushka De Silva",
    employmentType: "Full-time",
    historySummary: {
      attendanceDays: 344,
      leaveTakenDays: 12,
      payrollRuns: 18,
    },
  },
  {
    id: "emp-9",
    employeeCode: "EMP-0041",
    fullName: "Sanduni Ratnayake",
    email: "sanduni.r@pulsehr.lk",
    phone: "+94 77 110 5500",
    department: "People Operations",
    role: "Admin",
    jobTitle: "Head of People & Operations",
    status: "Active",
    startDate: "2021-04-05",
    location: "Colombo HQ",
    manager: "Board / Executive",
    employmentType: "Full-time",
    notes: "Primary system administrator for roles and workforce policies.",
    historySummary: {
      attendanceDays: 892,
      leaveTakenDays: 24,
      payrollRuns: 44,
    },
  },
  {
    id: "emp-10",
    employeeCode: "EMP-0098",
    fullName: "Malith Gunasekara",
    email: "malith.g@pulsehr.lk",
    phone: "+94 71 605 8831",
    department: "Engineering",
    role: "Employee",
    jobTitle: "Systems Engineer",
    status: "Inactive",
    startDate: "2022-05-16",
    location: "Colombo HQ",
    manager: "Ruwan Wijesinghe",
    employmentType: "Full-time",
    deactivatedAt: "2026-10-31",
    notes: "Offboarded at end of October. Historical records retained.",
    historySummary: {
      attendanceDays: 612,
      leaveTakenDays: 21,
      payrollRuns: 30,
    },
  },
  {
    id: "emp-11",
    employeeCode: "EMP-0130",
    fullName: "Ishara Mendis",
    email: "ishara.m@pulsehr.lk",
    phone: "+94 76 842 1903",
    department: "Finance",
    role: "Employee",
    jobTitle: "Accounts Executive",
    status: "Inactive",
    startDate: "2023-01-23",
    location: "Galle Branch",
    manager: "Fathima Rizwan",
    employmentType: "Contract",
    deactivatedAt: "2026-09-30",
    notes: "Fixed-term contract completed. Payroll and leave logs preserved.",
    historySummary: {
      attendanceDays: 402,
      leaveTakenDays: 10,
      payrollRuns: 20,
    },
  },
]
