import type { SupabaseClient } from "@supabase/supabase-js"
import type { WorkSchedule } from "./types"

export interface WorkScheduleDbRow {
  id: string
  name: string
  location: string
  work_days: number[]
  start_time: string
  end_time: string
  break_minutes: number
  grace_minutes: number
  half_day_threshold_hours: number | string
  is_default: boolean
  status: string
}

export function mapWorkScheduleRow(row: WorkScheduleDbRow): WorkSchedule {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    workDays: Array.isArray(row.work_days) ? row.work_days : [1, 2, 3, 4, 5],
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    breakMinutes: row.break_minutes,
    graceMinutes: row.grace_minutes,
    halfDayThresholdHours: Number(row.half_day_threshold_hours),
    isDefault: row.is_default,
    status: row.status === "Inactive" ? "Inactive" : "Active",
  }
}

export async function loadWorkSchedules(
  supabase: SupabaseClient
): Promise<{ schedules: WorkSchedule[]; error: string | null }> {
  const { data, error } = await supabase
    .from("work_schedules")
    .select(
      "id, name, location, work_days, start_time, end_time, break_minutes, grace_minutes, half_day_threshold_hours, is_default, status"
    )
    .order("is_default", { ascending: false })
    .order("name", { ascending: true })
    .returns<WorkScheduleDbRow[]>()

  if (error) {
    return { schedules: [], error: error.message }
  }

  return {
    schedules: (data ?? []).map(mapWorkScheduleRow),
    error: null,
  }
}
