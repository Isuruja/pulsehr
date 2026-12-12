import type { SupabaseClient } from "@supabase/supabase-js"
import {
  holidayCategories,
  type Holiday,
  type HolidayCategory,
  type HolidayScope,
  type HolidayStatus,
} from "@/lib/mock-holidays"

export interface HolidayDbRow {
  id: string
  name: string
  holiday_date: string
  category: string
  scope: string
  exclude_from_absence: boolean
  status: string
  description: string | null
  deactivated_at: string | null
}

function normalizeCategory(value: string): HolidayCategory {
  if ((holidayCategories as readonly string[]).includes(value)) {
    return value as HolidayCategory
  }
  return "Public Holiday"
}

function normalizeScope(value: string): HolidayScope {
  if (value === "Colombo HQ" || value === "Operations & Retail") {
    return value
  }
  return "All Staff"
}

function normalizeStatus(value: string): HolidayStatus {
  return value === "Inactive" ? "Inactive" : "Active"
}

export function mapHolidayRow(row: HolidayDbRow): Holiday {
  return {
    id: row.id,
    name: row.name,
    date: row.holiday_date,
    category: normalizeCategory(row.category),
    scope: normalizeScope(row.scope),
    excludeFromAbsence: row.exclude_from_absence,
    status: normalizeStatus(row.status),
    description: row.description ?? undefined,
  }
}

export function getColomboTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

export async function loadHolidays(
  supabase: SupabaseClient
): Promise<{ holidays: Holiday[]; error: string | null }> {
  const { data, error } = await supabase
    .from("holidays")
    .select(
      "id, name, holiday_date, category, scope, exclude_from_absence, status, description, deactivated_at"
    )
    .order("holiday_date", { ascending: true })
    .returns<HolidayDbRow[]>()

  if (error) {
    return { holidays: [], error: error.message }
  }

  return {
    holidays: (data ?? []).map(mapHolidayRow),
    error: null,
  }
}
