"use server"

import { revalidatePath } from "next/cache"
import { isAppRole } from "@/lib/auth/roles"
import { canManageEmployeeAccount, hasCapability } from "@/lib/auth/permissions"
import {
  assertEmployeeAccountOperation,
  requireApiAuth,
  requireCapability,
} from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { loadScopedEmployees } from "@/lib/employees/queries"
import type { Employee, EmployeeRole, EmployeeStatus } from "@/lib/mock-employees"

async function resolveManagerId(
  supabase: Awaited<ReturnType<typeof requireApiAuth>>["supabase"],
  managerInput?: string | null,
  excludeEmployeeId?: string
): Promise<string | null> {
  const trimmed = managerInput?.trim()
  if (!trimmed || trimmed === "—") return null

  const { data } = await supabase
    .from("employees")
    .select("id, full_name, employee_code")
    .or(`full_name.ilike.${trimmed},employee_code.ilike.${trimmed}`)
    .limit(2)
    .returns<Array<{ id: string; full_name: string; employee_code: string }>>()

  const match = (data ?? []).find((row) => row.id !== excludeEmployeeId)
  return match?.id ?? null
}

function cleanOptionalText(value?: string | null): string | null {
  const trimmed = value?.trim()
  if (!trimmed || trimmed === "—") return null
  return trimmed
}

export async function getScopedEmployeesAction(): Promise<
  ActionResult<Employee[]>
> {
  try {
    const { user, supabase } = await requireApiAuth()
    const { employees, error } = await loadScopedEmployees(supabase, user)
    if (error) {
      return { ok: false, error, status: 403 }
    }
    return { ok: true, data: employees }
  } catch (err) {
    return toActionError(err)
  }
}

export async function createEmployeeRecordAction(input: {
  employeeCode: string
  fullName: string
  email: string
  phone?: string | null
  department: string
  role?: EmployeeRole
  jobTitle: string
  employmentType: "Full-time" | "Contract" | "Probation"
  startDate: string
  location: string
  manager?: string | null
  notes?: string | null
  profileId?: string | null
}): Promise<ActionResult<Employee>> {
  try {
    const { user, supabase } = await requireCapability("employees:write", {
      department: input.department,
      location: input.location,
    })

    if (input.profileId && user.role !== "Admin") {
      return {
        ok: false,
        error: "Only an Admin can link a user account to an employee record.",
        status: 403,
      }
    }

    if (input.role && input.role !== "Employee" && user.role !== "Admin") {
      return {
        ok: false,
        error: "Only an Admin can assign Admin or HR Manager roles.",
        status: 403,
      }
    }

    const managerId = await resolveManagerId(supabase, input.manager)

    const { data, error } = await supabase
      .from("employees")
      .insert({
        employee_code: input.employeeCode.trim(),
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: cleanOptionalText(input.phone),
        department: input.department.trim(),
        job_title: input.jobTitle.trim(),
        employment_type: input.employmentType,
        start_date: input.startDate,
        location: input.location.trim() || "Colombo HQ",
        manager_id: managerId,
        notes: cleanOptionalText(input.notes),
        profile_id: user.role === "Admin" ? (input.profileId ?? null) : null,
        created_by: user.id,
        status: "Active",
      })
      .select("id")
      .single<{ id: string }>()

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Unable to create employee record.",
        status: 400,
      }
    }

    revalidatePath("/employees")

    return {
      ok: true,
      data: {
        id: data.id,
        profileId: user.role === "Admin" ? (input.profileId ?? null) : null,
        managerId,
        employeeCode: input.employeeCode.trim(),
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: cleanOptionalText(input.phone) ?? "—",
        department: input.department.trim(),
        role: user.role === "Admin" ? (input.role ?? "Employee") : "Employee",
        jobTitle: input.jobTitle.trim(),
        status: "Active",
        startDate: input.startDate,
        location: input.location.trim() || "Colombo HQ",
        manager: cleanOptionalText(input.manager) ?? "—",
        employmentType: input.employmentType,
        notes: cleanOptionalText(input.notes) ?? undefined,
        historySummary: {
          attendanceDays: 0,
          leaveTakenDays: 0,
          payrollRuns: 0,
        },
      },
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateEmployeeRecordAction(input: {
  employeeId: string
  employeeCode: string
  fullName: string
  email: string
  phone?: string | null
  department: string
  role?: EmployeeRole
  jobTitle: string
  employmentType: "Full-time" | "Contract" | "Probation"
  startDate: string
  location: string
  manager?: string | null
  notes?: string | null
}): Promise<ActionResult<{ id: string; role: EmployeeRole }>> {
  try {
    const { user, supabase } = await requireCapability("employees:write")

    const target = await assertEmployeeAccountOperation(
      supabase,
      user,
      input.employeeId,
      "update_employee"
    )

    if (
      !hasCapability(user, "employees:write", {
        department: input.department,
        location: input.location,
      })
    ) {
      return {
        ok: false,
        error:
          "Cannot move employee to a department or location outside your HR scope.",
        status: 403,
      }
    }

    let resultingRole: EmployeeRole = target.linkedRole ?? "Employee"

    if (
      input.role &&
      isAppRole(input.role) &&
      target.profileId &&
      input.role !== target.linkedRole
    ) {
      const roleCheck = canManageEmployeeAccount(
        user,
        { profileId: target.profileId, role: target.linkedRole },
        "change_role"
      )
      if (!roleCheck.allowed) {
        return {
          ok: false,
          error:
            roleCheck.reason ?? "Only an Admin can change employee system roles.",
          status: 403,
        }
      }

      const { error: roleError } = await supabase
        .from("profiles")
        .update({ role: input.role })
        .eq("id", target.profileId)

      if (roleError) {
        return { ok: false, error: roleError.message, status: 403 }
      }

      await supabase.from("user_role_assignments").insert({
        profile_id: target.profileId,
        previous_role: target.linkedRole,
        new_role: input.role,
        changed_by: user.id,
        reason: "Updated from Employee Directory",
      })

      resultingRole = input.role
    } else if (
      input.role &&
      input.role !== resultingRole &&
      user.role !== "Admin"
    ) {
      return {
        ok: false,
        error: "Only an Admin can change system roles.",
        status: 403,
      }
    }

    const managerId = await resolveManagerId(
      supabase,
      input.manager,
      input.employeeId
    )

    const { error } = await supabase
      .from("employees")
      .update({
        employee_code: input.employeeCode.trim(),
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: cleanOptionalText(input.phone),
        department: input.department.trim(),
        job_title: input.jobTitle.trim(),
        employment_type: input.employmentType,
        start_date: input.startDate,
        location: input.location.trim() || "Colombo HQ",
        manager_id: managerId,
        notes: cleanOptionalText(input.notes),
      })
      .eq("id", input.employeeId)

    if (error) {
      return { ok: false, error: error.message, status: 400 }
    }

    revalidatePath("/employees")

    return { ok: true, data: { id: input.employeeId, role: resultingRole } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function toggleEmployeeStatusAction(input: {
  employeeId: string
  targetStatus: EmployeeStatus
}): Promise<
  ActionResult<{
    id: string
    status: EmployeeStatus
    deactivatedAt?: string
    accountSynced: boolean
  }>
> {
  try {
    const { user, supabase } = await requireCapability("employees:write")

    const operation =
      input.targetStatus === "Inactive"
        ? "deactivate_employee"
        : "update_employee"

    const target = await assertEmployeeAccountOperation(
      supabase,
      user,
      input.employeeId,
      operation
    )

    const nowIso = new Date().toISOString()
    const employeePayload =
      input.targetStatus === "Inactive"
        ? {
            status: "Inactive",
            deactivated_at: nowIso,
            deactivated_by: user.id,
          }
        : {
            status: "Active",
            deactivated_at: null,
            deactivated_by: null,
          }

    // Deactivate/activate rather than hard-delete to preserve attendance, leave, and payroll history
    const { error: empError } = await supabase
      .from("employees")
      .update(employeePayload)
      .eq("id", input.employeeId)

    if (empError) {
      return { ok: false, error: empError.message, status: 403 }
    }

    let accountSynced = false
    if (target.profileId && user.role === "Admin" && target.profileId !== user.id) {
      const accountCheck = canManageEmployeeAccount(
        user,
        { profileId: target.profileId, role: target.linkedRole },
        "toggle_account_status"
      )
      if (accountCheck.allowed) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update(employeePayload)
          .eq("id", target.profileId)

        if (!profileError) {
          accountSynced = true
        }
      }
    }

    revalidatePath("/employees")

    return {
      ok: true,
      data: {
        id: input.employeeId,
        status: input.targetStatus,
        deactivatedAt:
          input.targetStatus === "Inactive" ? nowIso.slice(0, 10) : undefined,
        accountSynced,
      },
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function deactivateEmployeeRecordAction(input: {
  employeeId: string
}): Promise<ActionResult<{ id: string; status: "Inactive" }>> {
  const res = await toggleEmployeeStatusAction({
    employeeId: input.employeeId,
    targetStatus: "Inactive",
  })
  if (!res.ok) return res
  return { ok: true, data: { id: res.data.id, status: "Inactive" } }
}
