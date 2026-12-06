export type AttendanceStatus = "Present" | "Late" | "On Leave" | "Absent"

export interface AttendanceRecord {
  id: string
  employeeCode: string
  name: string
  role: string
  department: string
  checkIn: string
  method: "Face" | "PIN" | "—"
  status: AttendanceStatus
}

export interface AttendanceChartPoint {
  label: string
  present: number
  previous: number
}

export const kpiMetrics = [
  {
    id: "total-employees",
    label: "Total Employees",
    value: "248",
    delta: "+6 this month",
    detail: "242 active · 6 onboarding",
    tone: "neutral" as const,
  },
  {
    id: "present-today",
    label: "Present Today",
    value: "214",
    delta: "86.3% attendance",
    detail: "+2.1% vs last week",
    tone: "positive" as const,
  },
  {
    id: "absent-today",
    label: "Absent Today",
    value: "18",
    delta: "7.3% of workforce",
    detail: "12 approved leave · 6 unscheduled",
    tone: "neutral" as const,
  },
  {
    id: "late-arrivals",
    label: "Late Arrivals",
    value: "16",
    delta: "6.5% of present",
    detail: "Checked in after 09:00 AM",
    tone: "neutral" as const,
  },
] as const

export const attendanceChartData: Record<"week" | "twoWeeks", AttendanceChartPoint[]> = {
  week: [
    { label: "Mon", present: 218, previous: 209 },
    { label: "Tue", present: 224, previous: 214 },
    { label: "Wed", present: 211, previous: 216 },
    { label: "Thu", present: 221, previous: 212 },
    { label: "Fri", present: 214, previous: 208 },
  ],
  twoWeeks: [
    { label: "Nov 23", present: 206, previous: 201 },
    { label: "Nov 24", present: 212, previous: 205 },
    { label: "Nov 25", present: 215, previous: 208 },
    { label: "Nov 26", present: 209, previous: 204 },
    { label: "Nov 27", present: 207, previous: 202 },
    { label: "Nov 30", present: 218, previous: 209 },
    { label: "Dec 1", present: 224, previous: 214 },
    { label: "Dec 2", present: 211, previous: 216 },
    { label: "Dec 3", present: 221, previous: 212 },
    { label: "Dec 4", present: 214, previous: 208 },
  ],
}

export const recentAttendance: AttendanceRecord[] = [
  {
    id: "att-1",
    employeeCode: "EMP-0142",
    name: "Nadeesha Perera",
    role: "Senior Software Engineer",
    department: "Engineering",
    checkIn: "08:42 AM",
    method: "Face",
    status: "Present",
  },
  {
    id: "att-2",
    employeeCode: "EMP-0089",
    name: "Kasun Jayawardena",
    role: "Product Designer",
    department: "Product",
    checkIn: "08:55 AM",
    method: "Face",
    status: "Present",
  },
  {
    id: "att-3",
    employeeCode: "EMP-0114",
    name: "Fathima Rizwan",
    role: "Payroll Specialist",
    department: "Finance",
    checkIn: "09:18 AM",
    method: "PIN",
    status: "Late",
  },
  {
    id: "att-4",
    employeeCode: "EMP-0203",
    name: "Dinesh Silva",
    role: "Operations Coordinator",
    department: "Operations",
    checkIn: "08:49 AM",
    method: "Face",
    status: "Present",
  },
  {
    id: "att-5",
    employeeCode: "EMP-0176",
    name: "Tharushi Fernando",
    role: "People Partner",
    department: "People Operations",
    checkIn: "—",
    method: "—",
    status: "On Leave",
  },
  {
    id: "att-6",
    employeeCode: "EMP-0191",
    name: "Praveen Kumar",
    role: "Support Lead",
    department: "Customer Success",
    checkIn: "09:27 AM",
    method: "PIN",
    status: "Late",
  },
  {
    id: "att-7",
    employeeCode: "EMP-0225",
    name: "Dilshan Wickramasinghe",
    role: "QA Engineer",
    department: "Engineering",
    checkIn: "08:37 AM",
    method: "Face",
    status: "Present",
  },
  {
    id: "att-8",
    employeeCode: "EMP-0158",
    name: "Hiruni Senanayake",
    role: "Marketing Analyst",
    department: "Growth",
    checkIn: "—",
    method: "—",
    status: "Absent",
  },
]

export const upcomingHolidays = [
  {
    id: "hol-1",
    date: "Dec 14",
    name: "Unduvap Full Moon Poya Day",
    type: "Poya Holiday",
  },
  {
    id: "hol-2",
    date: "Dec 25",
    name: "Christmas Day",
    type: "Public Holiday",
  },
  {
    id: "hol-3",
    date: "Jan 15",
    name: "Tamil Thai Pongal Day",
    type: "Public Holiday",
  },
] as const
