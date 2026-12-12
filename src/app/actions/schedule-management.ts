"use server"

import { revalidatePath } from "next/cache"
import { requireCapability } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import {
  mapWorkScheduleRow,
  type WorkScheduleDbRow,
} from "@/lib/attendance/schedules"
import type { WorkSchedule } from "@/lib/attendance/types"

function revalidateScheduleRoutes() {
  revalidatePath("/attendance")
  revalidatePath("/settings")
  revalidatePath("/leave")
}

export async function createWorkScheduleAction(input: {
  name: string
  location: string
  workDays: number[]
  startTime: string
  endTime: string
  breakMinutes: number
  graceMinutes: number
  halfDayThresholdHours?: number
  isDefault?: boolean
}): Promise<ActionResult<WorkSchedule>> {
  try {
    const location = input.location.trim()
    const { user, supabase } = await requireCapability("settings:schedules", {
      location,
    })

    const name = input.name.trim()
    if (!name || !location) {
      return {
        ok: false,
        error: "Schedule name and location are required.",
        status: 400,
      }
    }

    const workDays = [...new Set(input.workDays)].filter(
      (d) => Number.isInteger(d) && d >= 1 && d <= 7
    )
    if (workDays.length === 0) {
      return {
        ok: false,
        error: "Select at least one working day.",
        status: 400,
      }
    }

    if (input.endTime <= input.startTime) {
      return {
        ok: false,
        error: "End time must be after start time.",
        status: 400,
      }
    }

    if (input.isDefault) {
      await supabase
        .from("work_schedules")
        .update({ is_default: false })
        .eq("is_default", true)
        .eq("status", "Active")
    }

    const { data, error } = await supabase
      .from("work_schedules")
      .insert({
        name,
        location,
        work_days: workDays.sort((a, b) => a - b),
        start_time: input.startTime,
        end_time: input.endTime,
        break_minutes: input.breakMinutes,
        grace_minutes: input.graceMinutes,
        half_day_threshold_hours: input.halfDayThresholdHours ?? 4,
        is_default: Boolean(input.isDefault),
        status: "Active",
      })
      .select(
        "id, name, location, work_days, start_time, end_time, break_minutes, grace_minutes, half_day_threshold_hours, is_default, status"
      )
      .single<WorkScheduleDbRow>()

    if (error || !data) {
      if (error?.code === "23505") {
        return {
          ok: false,
          error: "A work schedule with this name already exists.",
          status: 400,
        }
      }
      return {
        ok: false,
        error: error?.message ?? "Failed to create work schedule.",
        status: 400,
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "work_schedule.created",
      entity_type: "work_schedules",
      entity_id: data.id,
      metadata: { name: data.name, location: data.location },
    })

    revalidateScheduleRoutes()
    return { ok: true, data: mapWorkScheduleRow(data) }
  } catch (err) {
    return toActionError(err)
  }
}

export async function toggleWorkScheduleStatusAction(input: {
  id: string
  nextStatus: "Active" | "Inactive"
}): Promise<ActionResult<WorkSchedule>> {
  try {
    const { user, supabase } = await requireCapability("settings:schedules")
    const { data: existing } = await supabase
      .from("work_schedules")
      .select("id, location")
      .eq("id", input.id)
      .maybeSingle<{ id: string; location: string }>()

    if (!existing) {
      return { ok: false, error: "Work schedule not found.", status: 400 }
    }

    await requireCapability("settings:schedules", {
      location: existing.location,
    })

    const isDeactivating = input.nextStatus === "Inactive"
    const { data, error } = await supabase
      .from("work_schedules")
      .update({
        status: input.nextStatus,
        deactivated_at: isDeactivating ? new Date().toISOString() : null,
        is_default: isDeactivating ? false : undefined,
      })
      .eq("id", input.id)
      .select(
        "id, name, location, work_days, start_time, end_time, break_minutes, grace_minutes, half_day_threshold_hours, is_default, status"
      )
      .single<WorkScheduleDbRow>()

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Failed to update work schedule status.",
        status: 400,
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: isDeactivating
        ? "work_schedule.deactivated"
        : "work_schedule.activated",
      entity_type: "work_schedules",
      entity_id: data.id,
      metadata: { name: data.name, status: data.status },
    })

    revalidateScheduleRoutes()
    return { ok: true, data: mapWorkScheduleRow(data) }
  } catch (err) {
    return toActionError(err)
  }
}

export async function assignEmployeeScheduleAction(input: {
  employeeId: string
  workScheduleId: string | null
}): Promise<ActionResult<{ employeeId: string; workScheduleId: string | null }>> {
  try {
    const { user, supabase } = await requireCapability("employees:write")

    const { data: emp } = await supabase
      .from("employees")
      .select("id, department, location")
      .eq("id", input.employeeId)
      .maybeSingle<{ id: string; department: string; location: string }>()

    if (!emp) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    await requireCapability("employees:write", {
      department: emp.department,
      location: emp.location,
    })

    const { error } = await supabase
      .from("employees")
      .update({ work_schedule_id: input.workScheduleId || null })
      .eq("id", emp.id)

    if (error) {
      return { ok: false, error: error.message, status: 400 }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "employee.work_schedule_assigned",
      entity_type: "employees",
      entity_id: emp.id,
      metadata: { work_schedule_id: input.workScheduleId },
    })

    revalidateScheduleRoutes()
    return {
      ok: true,
      data: {
        employeeId: emp.id,
        workScheduleId: input.workScheduleId || null,
      },
    }
  } catch (err) {
    return toActionError(err)
  }
}
