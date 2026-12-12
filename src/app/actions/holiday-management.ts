"use server"

import { revalidatePath } from "next/cache"
import { requireCapability } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { mapHolidayRow, type HolidayDbRow } from "@/lib/holidays/queries"
import {
  initialHolidays,
  type Holiday,
  type HolidayCategory,
  type HolidayScope,
  type HolidayStatus,
} from "@/lib/mock-holidays"

function revalidateHolidayRoutes() {
  revalidatePath("/holidays")
  revalidatePath("/attendance")
  revalidatePath("/leave")
}

export async function createHolidayAction(input: {
  name: string
  date: string
  category: HolidayCategory
  scope: HolidayScope
  excludeFromAbsence: boolean
  description?: string
}): Promise<ActionResult<Holiday>> {
  try {
    const { user, supabase } = await requireCapability("holidays:write")
    const name = input.name.trim()

    if (!name) {
      return { ok: false, error: "Holiday name is required.", status: 400 }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      return { ok: false, error: "Valid holiday date is required.", status: 400 }
    }

    const { data, error } = await supabase
      .from("holidays")
      .insert({
        name,
        holiday_date: input.date,
        category: input.category,
        scope: input.scope,
        exclude_from_absence: input.excludeFromAbsence,
        status: "Active",
        description: input.description?.trim() || null,
        created_by: user.id,
      })
      .select(
        "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
      )
      .single<HolidayDbRow>()

    if (error || !data) {
      if (error?.code === "23505") {
        return {
          ok: false,
          error:
            "An active holiday with the same name, date, and scope already exists.",
          status: 400,
        }
      }
      return {
        ok: false,
        error: error?.message ?? "Failed to create holiday.",
        status: 400,
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "holiday.created",
      entity_type: "holidays",
      entity_id: data.id,
      metadata: {
        name: data.name,
        holiday_date: data.holiday_date,
        category: data.category,
        scope: data.scope,
        exclude_from_absence: data.exclude_from_absence,
      },
    })

    revalidateHolidayRoutes()
    return { ok: true, data: mapHolidayRow(data) }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateHolidayAction(input: {
  id: string
  name: string
  date: string
  category: HolidayCategory
  scope: HolidayScope
  excludeFromAbsence: boolean
  description?: string
}): Promise<ActionResult<Holiday>> {
  try {
    const { user, supabase } = await requireCapability("holidays:write")
    const name = input.name.trim()

    if (!name) {
      return { ok: false, error: "Holiday name is required.", status: 400 }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      return { ok: false, error: "Valid holiday date is required.", status: 400 }
    }

    const { data, error } = await supabase
      .from("holidays")
      .update({
        name,
        holiday_date: input.date,
        category: input.category,
        scope: input.scope,
        exclude_from_absence: input.excludeFromAbsence,
        description: input.description?.trim() || null,
      })
      .eq("id", input.id)
      .select(
        "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
      )
      .single<HolidayDbRow>()

    if (error || !data) {
      if (error?.code === "23505") {
        return {
          ok: false,
          error:
            "Another active holiday with the same name, date, and scope already exists.",
          status: 400,
        }
      }
      return {
        ok: false,
        error: error?.message ?? "Failed to update holiday.",
        status: 400,
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "holiday.updated",
      entity_type: "holidays",
      entity_id: data.id,
      metadata: {
        name: data.name,
        holiday_date: data.holiday_date,
        category: data.category,
        scope: data.scope,
        exclude_from_absence: data.exclude_from_absence,
      },
    })

    revalidateHolidayRoutes()
    return { ok: true, data: mapHolidayRow(data) }
  } catch (err) {
    return toActionError(err)
  }
}

export async function toggleHolidayStatusAction(input: {
  id: string
  nextStatus: HolidayStatus
}): Promise<ActionResult<Holiday>> {
  try {
    const { user, supabase } = await requireCapability("holidays:write")
    const isDeactivating = input.nextStatus === "Inactive"

    const { data, error } = await supabase
      .from("holidays")
      .update({
        status: input.nextStatus,
        deactivated_at: isDeactivating ? new Date().toISOString() : null,
      })
      .eq("id", input.id)
      .select(
        "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
      )
      .single<HolidayDbRow>()

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Failed to update holiday status.",
        status: 400,
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: isDeactivating ? "holiday.deactivated" : "holiday.activated",
      entity_type: "holidays",
      entity_id: data.id,
      metadata: {
        name: data.name,
        holiday_date: data.holiday_date,
        status: data.status,
      },
    })

    revalidateHolidayRoutes()
    return { ok: true, data: mapHolidayRow(data) }
  } catch (err) {
    return toActionError(err)
  }
}

export async function syncSriLankanHolidaysAction(
  year?: number
): Promise<ActionResult<{ insertedCount: number; holidays: Holiday[] }>> {
  try {
    const { user, supabase } = await requireCapability("holidays:write")

    const { data: existingRows, error: fetchError } = await supabase
      .from("holidays")
      .select(
        "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
      )
      .returns<HolidayDbRow[]>()

    if (fetchError) {
      return { ok: false, error: fetchError.message, status: 400 }
    }

    const existingKeys = new Set(
      (existingRows ?? [])
        .filter((row) => row.status === "Active")
        .map(
          (row) =>
            `${row.holiday_date}::${row.scope}::${row.name.trim().toLowerCase()}`
        )
    )

    const candidates = initialHolidays.filter((item) => {
      if (year && !item.date.startsWith(`${year}-`)) return false
      const key = `${item.date}::${item.scope}::${item.name.trim().toLowerCase()}`
      return !existingKeys.has(key)
    })

    if (candidates.length > 0) {
      const { error: insertError } = await supabase.from("holidays").insert(
        candidates.map((item) => ({
          name: item.name,
          holiday_date: item.date,
          category: item.category,
          scope: item.scope,
          exclude_from_absence: item.excludeFromAbsence,
          status: "Active",
          description: item.description ?? null,
          created_by: user.id,
        }))
      )

      if (insertError) {
        return { ok: false, error: insertError.message, status: 400 }
      }

      await supabase.from("audit_logs").insert({
        actor_profile_id: user.id,
        actor_role: user.role,
        action: "holiday.sri_lanka_calendar_synced",
        entity_type: "holidays",
        metadata: {
          year: year ?? "all",
          inserted_count: candidates.length,
        },
      })
    }

    const { data: updatedRows, error: reloadError } = await supabase
      .from("holidays")
      .select(
        "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
      )
      .order("holiday_date", { ascending: true })
      .returns<HolidayDbRow[]>()

    if (reloadError) {
      return { ok: false, error: reloadError.message, status: 400 }
    }

    revalidateHolidayRoutes()
    return {
      ok: true,
      data: {
        insertedCount: candidates.length,
        holidays: (updatedRows ?? []).map(mapHolidayRow),
      },
    }
  } catch (err) {
    return toActionError(err)
  }
}
