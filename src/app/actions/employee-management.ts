"use server"

import { canAccessEmployeeRecord, hasCapability } from "@/lib/auth/permissions"
import {
  assertEmployeeAccountOperation,
  requireApiAuth,
  requireCapability,
} from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"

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
  status: "Active" | "Inactive"
  start_date: string
  location: string
}

export async function getScopedEmployeesAction(): Promise<
  ActionResult<EmployeeDbRow[]>
> {
  try {
    const { user, supabase } = await requireApiAuth()

    let query = supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, email, phone, department, job_title, employment_type, status, start_date, location"
      )
      .order("full_name", { ascending: true })

    if (user.role === "Employee") {
      query = query.eq("profile_id", user.id)
    }

    const { data, error } = await query.returns<EmployeeDbRow[]>()
    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    // Defense-in-depth server filter on top of Supabase RLS
    const scoped = (data ?? []).filter((row) =>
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

    return { ok: true, data: scoped }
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
  jobTitle: string
  employmentType: "Full-time" | "Contract" | "Probation"
  startDate: string
  location: string
  profileId?: string | null
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, supabase } = await requireCapability("employees:write", {
      department: input.department,
      location: input.location,
    })

    // Only Admin may link a profile_id on employee creation
    if (input.profileId && user.role !== "Admin") {
      return {
        ok: false,
        error: "Only an Admin can link a user account to an employee record.",
        status: 403,
      }
    }

    const { data, error } = await supabase
      .from("employees")
      .insert({
        employee_code: input.employeeCode.trim(),
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone?.trim() || null,
        department: input.department.trim(),
        job_title: input.jobTitle.trim(),
        employment_type: input.employmentType,
        start_date: input.startDate,
        location: input.location.trim(),
        profile_id: user.role === "Admin" ? (input.profileId ?? null) : null,
        status: "Active",
      })
      .select("id")
      .single<{ id: string }>()

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Unable to create employee record.",
        status: 403,
      }
    }

    return { ok: true, data: { id: data.id } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateEmployeeRecordAction(input: {
  employeeId: string
  fullName: string
  phone?: string | null
  department: string
  jobTitle: string
  employmentType: "Full-time" | "Contract" | "Probation"
  location: string
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, supabase } = await requireCapability("employees:write")

    await assertEmployeeAccountOperation(
      supabase,
      user,
      input.employeeId,
      "update_employee"
    )

    // Ensure the destination department/location is also within HR Manager scope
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

    const { error } = await supabase
      .from("employees")
      .update({
        full_name: input.fullName.trim(),
        phone: input.phone?.trim() || null,
        department: input.department.trim(),
        job_title: input.jobTitle.trim(),
        employment_type: input.employmentType,
        location: input.location.trim(),
      })
      .eq("id", input.employeeId)

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    return { ok: true, data: { id: input.employeeId } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function deactivateEmployeeRecordAction(input: {
  employeeId: string
}): Promise<ActionResult<{ id: string; status: "Inactive" }>> {
  try {
    const { user, supabase } = await requireCapability("employees:write")

    await assertEmployeeAccountOperation(
      supabase,
      user,
      input.employeeId,
      "deactivate_employee"
    )

    // Deactivate rather than hard-delete to preserve attendance, leave, and payroll history
    const { error } = await supabase
      .from("employees")
      .update({
        status: "Inactive",
        deactivated_at: new Date().toISOString(),
        deactivated_by: user.id,
      })
      .eq("id", input.employeeId)

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    return { ok: true, data: { id: input.employeeId, status: "Inactive" } }
  } catch (err) {
    return toActionError(err)
  }
}
