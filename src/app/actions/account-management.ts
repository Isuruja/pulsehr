"use server"

import { isAppRole, type AppRole, type HrManagerPermissions } from "@/lib/auth/roles"
import { canManageEmployeeAccount } from "@/lib/auth/permissions"
import { requireAdmin } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function updateUserRoleAction(input: {
  targetProfileId: string
  newRole: AppRole
  reason?: string
}): Promise<ActionResult<{ profileId: string; role: AppRole }>> {
  try {
    const { user, supabase } = await requireAdmin()

    if (!UUID_REGEX.test(input.targetProfileId) || !isAppRole(input.newRole)) {
      return { ok: false, error: "Invalid profile ID or role.", status: 400 }
    }

    const check = canManageEmployeeAccount(
      user,
      { profileId: input.targetProfileId },
      "change_role"
    )
    if (!check.allowed) {
      return {
        ok: false,
        error: check.reason ?? "Forbidden.",
        status: 403,
      }
    }

    const { data: existing, error: fetchError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", input.targetProfileId)
      .maybeSingle<{ id: string; role: AppRole }>()

    if (fetchError || !existing) {
      return { ok: false, error: "Target user profile not found.", status: 400 }
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ role: input.newRole })
      .eq("id", input.targetProfileId)

    if (updateError) {
      return { ok: false, error: updateError.message, status: 403 }
    }

    await supabase.from("user_role_assignments").insert({
      profile_id: input.targetProfileId,
      previous_role: existing.role,
      new_role: input.newRole,
      changed_by: user.id,
      reason: input.reason?.trim() || "Updated by Admin",
    })

    return {
      ok: true,
      data: { profileId: input.targetProfileId, role: input.newRole },
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateHrPermissionsAction(input: {
  targetProfileId: string
  permissions: HrManagerPermissions
}): Promise<ActionResult<{ profileId: string }>> {
  try {
    const { user, supabase } = await requireAdmin()

    if (!UUID_REGEX.test(input.targetProfileId)) {
      return { ok: false, error: "Invalid profile ID.", status: 400 }
    }

    const check = canManageEmployeeAccount(
      user,
      { profileId: input.targetProfileId },
      "manage_hr_permissions"
    )
    if (!check.allowed) {
      return {
        ok: false,
        error: check.reason ?? "Forbidden.",
        status: 403,
      }
    }

    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", input.targetProfileId)
      .maybeSingle<{ id: string; role: string }>()

    if (!targetProfile || targetProfile.role !== "HR Manager") {
      return {
        ok: false,
        error: "HR permissions can only be assigned to an HR Manager profile.",
        status: 400,
      }
    }

    // Deactivate any prior active permission record, then insert the new active scope
    await supabase
      .from("hr_manager_permissions")
      .update({ status: "Inactive", deactivated_at: new Date().toISOString() })
      .eq("profile_id", input.targetProfileId)
      .eq("status", "Active")

    const { error: insertError } = await supabase
      .from("hr_manager_permissions")
      .insert({
        profile_id: input.targetProfileId,
        assigned_departments: input.permissions.assignedDepartments,
        assigned_locations: input.permissions.assignedLocations,
        can_manage_employees: input.permissions.canManageEmployees,
        can_manage_attendance: input.permissions.canManageAttendance,
        can_approve_leave: input.permissions.canApproveLeave,
        can_manage_holidays: input.permissions.canManageHolidays,
        can_manage_payroll: input.permissions.canManagePayroll,
        can_view_reports: input.permissions.canViewReports,
        status: "Active",
        granted_by: user.id,
      })

    if (insertError) {
      return { ok: false, error: insertError.message, status: 403 }
    }

    return { ok: true, data: { profileId: input.targetProfileId } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function setAccountStatusAction(input: {
  targetProfileId: string
  status: "Active" | "Inactive"
}): Promise<ActionResult<{ profileId: string; status: "Active" | "Inactive" }>> {
  try {
    const { user, supabase } = await requireAdmin()

    if (!UUID_REGEX.test(input.targetProfileId)) {
      return { ok: false, error: "Invalid profile ID.", status: 400 }
    }

    const check = canManageEmployeeAccount(
      user,
      { profileId: input.targetProfileId },
      "toggle_account_status"
    )
    if (!check.allowed) {
      return {
        ok: false,
        error: check.reason ?? "Forbidden.",
        status: 403,
      }
    }

    const updatePayload =
      input.status === "Inactive"
        ? {
            status: "Inactive",
            deactivated_at: new Date().toISOString(),
            deactivated_by: user.id,
          }
        : {
            status: "Active",
            deactivated_at: null,
            deactivated_by: null,
          }

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", input.targetProfileId)

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    return {
      ok: true,
      data: { profileId: input.targetProfileId, status: input.status },
    }
  } catch (err) {
    return toActionError(err)
  }
}
