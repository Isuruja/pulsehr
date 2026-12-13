import { getIsoWeekday } from "@/lib/attendance/evaluation"
import type { Holiday } from "@/lib/mock-holidays"

export interface LeaveDaysCalculation {
  daysCount: number
  totalCalendarDays: number
  excludedHolidays: string[]
  weekendDays: number
}

/**
 * Computes schedule-aware working days between startDate and endDate (inclusive),
 * excluding non-working days (per employee work schedule, default Mon-Fri) and
 * active Sri Lankan holidays marked for absence exclusion within the employee's location scope.
 */
export function calculateScheduleAwareLeaveDays({
  startDate,
  endDate,
  holidays,
  location = "All Staff",
  workDays = [1, 2, 3, 4, 5],
}: {
  startDate: string
  endDate: string
  holidays: Holiday[]
  location?: string
  workDays?: number[]
}): LeaveDaysCalculation {
  if (!startDate || !endDate || endDate < startDate) {
    return {
      daysCount: 0,
      totalCalendarDays: 0,
      excludedHolidays: [],
      weekendDays: 0,
    }
  }

  const effectiveWorkDays =
    workDays.length > 0 ? workDays : [1, 2, 3, 4, 5]

  const holidayMap = new Map<string, string[]>()
  for (const holiday of holidays) {
    if (
      holiday.status === "Active" &&
      holiday.excludeFromAbsence &&
      (holiday.scope === "All Staff" || holiday.scope === location)
    ) {
      const existing = holidayMap.get(holiday.date) ?? []
      existing.push(holiday.name)
      holidayMap.set(holiday.date, existing)
    }
  }

  const [sy, sm, sd] = startDate.split("-").map(Number)
  const [ey, em, ed] = endDate.split("-").map(Number)
  const current = new Date(Date.UTC(sy, sm - 1, sd))
  const end = new Date(Date.UTC(ey, em - 1, ed))

  if (Number.isNaN(current.getTime()) || Number.isNaN(end.getTime())) {
    return {
      daysCount: 0,
      totalCalendarDays: 0,
      excludedHolidays: [],
      weekendDays: 0,
    }
  }

  let daysCount = 0
  let totalCalendarDays = 0
  let weekendDays = 0
  const excludedHolidays: string[] = []

  while (current <= end) {
    totalCalendarDays += 1
    const iso = current.toISOString().slice(0, 10)
    const isoWeekday = getIsoWeekday(iso)
    const isWorkDay = effectiveWorkDays.includes(isoWeekday)
    const holidayNames = holidayMap.get(iso)

    if (!isWorkDay) {
      weekendDays += 1
    } else if (holidayNames && holidayNames.length > 0) {
      excludedHolidays.push(...holidayNames)
    } else {
      daysCount += 1
    }

    current.setUTCDate(current.getUTCDate() + 1)
  }

  return {
    daysCount,
    totalCalendarDays,
    excludedHolidays,
    weekendDays,
  }
}

/**
 * Checks whether two inclusive YYYY-MM-DD date ranges overlap.
 */
export function doDateRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA <= endB && startB <= endA
}
