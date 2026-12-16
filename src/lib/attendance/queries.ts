import type { SupabaseClient } from "@supabase/supabase-js"
import { canAccessEmployeeRecord } from "@/lib/auth/permissions"
import type { AuthenticatedUser } from "@/lib/auth/roles"
import { getColomboTodayIso, loadHolidays } from "@/lib/holidays/queries"
import type { AttendanceStatus } from "@/lib/mock-attendance"
import type { Holiday } from "@/lib/mock-holidays"
import { loadWorkSchedules } from "./schedules"
import type {
  ApprovedLeaveSpan,
  AttendanceEmployee,
  AttendanceRecordItem,
  AttendanceVerificationMethod,
  WorkSchedule,
} from "./types"

interface EmployeeRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  job_title: string
  status: string
  start_date: string
  location: string
  work_schedule_id: string | null
}

interface CredentialMetaRow {
  employee_id: string
  pin_hash: string | null
  pin_locked_until: string | null
  face_consent_given: boolean
  face_enrolled_at: string | null
}

interface AttendanceDbRow {
  id: string
  employee_id: string
  work_schedule_id: string | null
  attendance_date: string
  check_in_at: string | null
  check_out_at: string | null
  work_minutes: number | null
  verification_method: string
  status: string
  location: string
  is_holiday_excluded: boolean
  notes: string | null
}

interface ApprovedLeaveRow {
  id: string
  employee_id: string
  leave_type: string
  start_date: string
  end_date: string
}

export function formatColomboTime(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "—"
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleTimeString("en-US", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

export function formatWorkMinutes(
  minutes: number | null,
  hasCheckIn: boolean,
  hasCheckOut: boolean
): string {
  if (minutes !== null && minutes >= 0) {
    const hrs = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hrs}h ${String(mins).padStart(2, "0")}m`
  }
  if (hasCheckIn && !hasCheckOut) {
    return "In progress"
  }
  return "—"
}

function normalizeAttendanceStatus(value: string): AttendanceStatus {
  if (
    value === "Present" ||
    value === "Late" ||
    value === "On Leave" ||
    value === "Absent"
  ) {
    return value
  }
  return "Present"
}

function normalizeMethod(
  value: string,
  hasCheckIn: boolean
): AttendanceVerificationMethod {
  if (!hasCheckIn) return "—"
  if (value === "Face" || value === "PIN" || value === "System") {
    return value
  }
  return "PIN"
}

export interface AttendanceWorkspaceData {
  todayIso: string
  employees: AttendanceEmployee[]
  records: AttendanceRecordItem[]
  workSchedules: WorkSchedule[]
  holidays: Holiday[]
  approvedLeaves: ApprovedLeaveSpan[]
  currentEmployeeId: string | null
  error: string | null
}

export async function loadAttendanceWorkspaceData(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<AttendanceWorkspaceData> {
  const todayIso = getColomboTodayIso()

  let empQuery = supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, full_name, department, job_title, status, start_date, location, work_schedule_id"
    )
    .order("full_name", { ascending: true })

  if (user.role === "Employee") {
    empQuery = empQuery.eq("profile_id", user.id)
  }

  const [
    { data: empRows, error: empError },
    { schedules, error: schedError },
    { holidays, error: holError },
  ] = await Promise.all([
    empQuery.returns<EmployeeRow[]>(),
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
  ])

  if (empError || schedError || holError) {
    return {
      todayIso,
      employees: [],
      records: [],
      workSchedules: schedules,
      holidays,
      approvedLeaves: [],
      currentEmployeeId: null,
      error: empError?.message ?? schedError ?? holError ?? "Failed to load attendance data.",
    }
  }

  const accessibleEmployees = (empRows ?? []).filter((row) =>
    canAccessEmployeeRecord(
      user,
      {
        profileId: row.profile_id,
        department: row.department,
        location: row.location,
      },
      "read"
    )
  )

  const currentEmployee =
    accessibleEmployees.find((e) => e.profile_id === user.id) ?? null

  if (accessibleEmployees.length === 0) {
    return {
      todayIso,
      employees: [],
      records: [],
      workSchedules: schedules,
      holidays,
      approvedLeaves: [],
      currentEmployeeId: currentEmployee?.id ?? null,
      error: null,
    }
  }

  const employeeIds = accessibleEmployees.map((e) => e.id)

  const [{ data: credRows }, { data: attRows, error: attError }, { data: leaveRows }] =
    await Promise.all([
      supabase
        .from("employee_check_in_credentials")
        .select(
          "employee_id, pin_hash, pin_locked_until, face_consent_given, face_enrolled_at"
        )
        .in("employee_id", employeeIds)
        .returns<CredentialMetaRow[]>(),
      supabase
        .from("attendance_records")
        .select(
          "id, employee_id, work_schedule_id, attendance_date, check_in_at, check_out_at, work_minutes, verification_method, status, location, is_holiday_excluded, notes"
        )
        .in("employee_id", employeeIds)
        .order("attendance_date", { ascending: false })
        .order("check_in_at", { ascending: false })
        .limit(500)
        .returns<AttendanceDbRow[]>(),
      supabase
        .from("leave_requests")
        .select("id, employee_id, leave_type, start_date, end_date")
        .in("employee_id", employeeIds)
        .eq("status", "Approved")
        .returns<ApprovedLeaveRow[]>(),
    ])

  const credMap = new Map<string, CredentialMetaRow>()
  for (const cred of credRows ?? []) {
    credMap.set(cred.employee_id, cred)
  }

  const employees: AttendanceEmployee[] = accessibleEmployees.map((row) => {
    const cred = credMap.get(row.id)
    return {
      id: row.id,
      profileId: row.profile_id,
      employeeCode: row.employee_code,
      name: row.full_name,
      role: row.job_title,
      department: row.department,
      location: row.location,
      status: row.status === "Inactive" ? "Inactive" : "Active",
      startDate: row.start_date,
      workScheduleId: row.work_schedule_id,
      pinConfigured: Boolean(cred?.pin_hash),
      pinLockedUntil: cred?.pin_locked_until ?? null,
      faceConsentGiven: Boolean(cred?.face_consent_given),
      faceEnrolled: Boolean(cred?.face_consent_given && cred?.face_enrolled_at),
    }
  })

  const employeeById = new Map(employees.map((e) => [e.id, e]))

  const records: AttendanceRecordItem[] = (attRows ?? [])
    .map((row): AttendanceRecordItem | null => {
      const emp = employeeById.get(row.employee_id)
      if (!emp) return null
      const hasCheckIn = Boolean(row.check_in_at)
      const hasCheckOut = Boolean(row.check_out_at)
      return {
        id: row.id,
        employeeId: row.employee_id,
        employeeCode: emp.employeeCode,
        name: emp.name,
        role: emp.role,
        department: emp.department,
        location: row.location || emp.location,
        date: row.attendance_date,
        checkIn: formatColomboTime(row.check_in_at),
        checkOut: formatColomboTime(row.check_out_at),
        checkInAt: row.check_in_at,
        checkOutAt: row.check_out_at,
        workHours: formatWorkMinutes(row.work_minutes, hasCheckIn, hasCheckOut),
        workMinutes: row.work_minutes,
        method: normalizeMethod(row.verification_method, hasCheckIn),
        status: normalizeAttendanceStatus(row.status),
        isHolidayExcluded: row.is_holiday_excluded,
        note: row.notes,
      }
    })
    .filter((r): r is AttendanceRecordItem => r !== null)

  const approvedLeaves: ApprovedLeaveSpan[] = (leaveRows ?? []).map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
  }))

  return {
    todayIso,
    employees,
    records,
    workSchedules: schedules,
    holidays,
    approvedLeaves,
    currentEmployeeId: currentEmployee?.id ?? null,
    error: attError ? attError.message : null,
  }
}
