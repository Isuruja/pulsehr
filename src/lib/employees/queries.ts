import type { SupabaseClient } from "@supabase/supabase-js"
import { isAppRole, type AuthenticatedUser } from "@/lib/auth/roles"
import { canAccessEmployeeRecord } from "@/lib/auth/permissions"
import type {
  Employee,
  EmployeeRole,
  EmployeeStatus,
  EmploymentType,
} from "@/lib/mock-employees"

export interface EmployeeDbRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  email: string
  phone: string | null
  department: string
  job_title: string
  employment_type: string
  status: string
  start_date: string
  location: string
  manager_id: string | null
  notes: string | null
  deactivated_at: string | null
}

function normalizeEmploymentType(value: string): EmploymentType {
  if (value === "Contract" || value === "Probation") return value
  return "Full-time"
}

function normalizeStatus(value: string): EmployeeStatus {
  return value === "Inactive" ? "Inactive" : "Active"
}

export async function loadScopedEmployees(
  supabase: SupabaseClient,
  user: AuthenticatedUser
): Promise<{ employees: Employee[]; error: string | null }> {
  let query = supabase
    .from("employees")
    .select(
      "id, profile_id, employee_code, full_name, email, phone, department, job_title, employment_type, status, start_date, location, manager_id, notes, deactivated_at"
    )
    .order("full_name", { ascending: true })

  if (user.role === "Employee") {
    query = query.eq("profile_id", user.id)
  }

  const { data: rows, error } = await query.returns<EmployeeDbRow[]>()

  if (error) {
    return { employees: [], error: error.message }
  }

  const accessibleRows = (rows ?? []).filter((row) =>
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

  if (accessibleRows.length === 0) {
    return { employees: [], error: null }
  }

  const employeeIds = accessibleRows.map((r) => r.id)
  const profileIds = accessibleRows
    .map((r) => r.profile_id)
    .filter((id): id is string => Boolean(id))

  const nameById = new Map<string, string>()
  for (const row of accessibleRows) {
    nameById.set(row.id, row.full_name)
  }

  const roleByProfileId = new Map<string, EmployeeRole>()
  if (profileIds.length > 0) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, role")
      .in("id", profileIds)
      .returns<Array<{ id: string; role: string }>>()

    for (const p of profileRows ?? []) {
      if (isAppRole(p.role)) {
        roleByProfileId.set(p.id, p.role)
      }
    }
  }

  // Load preserved history counts (gracefully handle empty/restricted tables)
  const attendanceCounts = new Map<string, number>()
  const leaveDaysByEmployee = new Map<string, number>()
  const payrollCounts = new Map<string, number>()

  const [{ data: attRows }, { data: leaveRows }, { data: payRows }] =
    await Promise.all([
      supabase
        .from("attendance_records")
        .select("employee_id")
        .in("employee_id", employeeIds)
        .returns<Array<{ employee_id: string }>>(),
      supabase
        .from("leave_requests")
        .select("employee_id, days_count")
        .in("employee_id", employeeIds)
        .eq("status", "Approved")
        .returns<Array<{ employee_id: string; days_count: number }>>(),
      supabase
        .from("payroll_records")
        .select("employee_id")
        .in("employee_id", employeeIds)
        .returns<Array<{ employee_id: string }>>(),
    ])

  for (const r of attRows ?? []) {
    attendanceCounts.set(
      r.employee_id,
      (attendanceCounts.get(r.employee_id) ?? 0) + 1
    )
  }

  for (const r of leaveRows ?? []) {
    leaveDaysByEmployee.set(
      r.employee_id,
      (leaveDaysByEmployee.get(r.employee_id) ?? 0) + Number(r.days_count || 0)
    )
  }

  for (const r of payRows ?? []) {
    payrollCounts.set(r.employee_id, (payrollCounts.get(r.employee_id) ?? 0) + 1)
  }

  const employees: Employee[] = accessibleRows.map((row) => ({
    id: row.id,
    profileId: row.profile_id,
    managerId: row.manager_id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone ?? "—",
    department: row.department,
    role: row.profile_id
      ? (roleByProfileId.get(row.profile_id) ?? "Employee")
      : "Employee",
    jobTitle: row.job_title,
    status: normalizeStatus(row.status),
    startDate: row.start_date,
    location: row.location,
    manager: row.manager_id ? (nameById.get(row.manager_id) ?? "—") : "—",
    employmentType: normalizeEmploymentType(row.employment_type),
    notes: row.notes ?? undefined,
    deactivatedAt: row.deactivated_at
      ? row.deactivated_at.slice(0, 10)
      : undefined,
    historySummary: {
      attendanceDays: attendanceCounts.get(row.id) ?? 0,
      leaveTakenDays: leaveDaysByEmployee.get(row.id) ?? 0,
      payrollRuns: payrollCounts.get(row.id) ?? 0,
    },
  }))

  return { employees, error: null }
}
