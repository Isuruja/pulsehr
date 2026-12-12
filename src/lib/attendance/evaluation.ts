import type { Holiday } from "@/lib/mock-holidays"
import type {
  ApprovedLeaveSpan,
  AttendanceEmployee,
  AttendanceRecordItem,
  WorkSchedule,
} from "./types"

export function getIsoWeekday(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number)
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return utcDay === 0 ? 7 : utcDay
}

export function formatWorkDaysSummary(workDays: number[]): string {
  const labels: Record<number, string> = {
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
    7: "Sun",
  }
  const sorted = [...new Set(workDays)].sort((a, b) => a - b)
  if (
    sorted.length === 5 &&
    sorted[0] === 1 &&
    sorted[1] === 2 &&
    sorted[2] === 3 &&
    sorted[3] === 4 &&
    sorted[4] === 5
  ) {
    return "Mon – Fri"
  }
  return sorted.map((d) => labels[d] ?? String(d)).join(", ")
}

export function findApplicableHoliday(
  dateIso: string,
  location: string,
  holidays: Holiday[]
): Holiday | null {
  for (const holiday of holidays) {
    if (
      holiday.status === "Active" &&
      holiday.excludeFromAbsence &&
      holiday.date === dateIso &&
      (holiday.scope === "All Staff" || holiday.scope === location)
    ) {
      return holiday
    }
  }
  return null
}

export function findApprovedLeave(
  employeeId: string,
  dateIso: string,
  approvedLeaves: ApprovedLeaveSpan[]
): ApprovedLeaveSpan | null {
  for (const leave of approvedLeaves) {
    if (
      leave.employeeId === employeeId &&
      dateIso >= leave.startDate &&
      dateIso <= leave.endDate
    ) {
      return leave
    }
  }
  return null
}

export function resolveEmployeeSchedule(
  employee: Pick<AttendanceEmployee, "workScheduleId" | "location">,
  schedules: WorkSchedule[]
): WorkSchedule | null {
  const active = schedules.filter((s) => s.status === "Active")
  if (employee.workScheduleId) {
    const assigned = active.find((s) => s.id === employee.workScheduleId)
    if (assigned) return assigned
  }
  const byLocation = active.find((s) => s.location === employee.location)
  if (byLocation) return byLocation
  const defaultSchedule = active.find((s) => s.isDefault)
  if (defaultSchedule) return defaultSchedule
  return active[0] ?? null
}

export function isScheduledWorkDay(
  dateIso: string,
  schedule: WorkSchedule | null
): boolean {
  const workDays = schedule?.workDays?.length ? schedule.workDays : [1, 2, 3, 4, 5]
  return workDays.includes(getIsoWeekday(dateIso))
}

function parseTimeToMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(":").map(Number)
  return (hh || 0) * 60 + (mm || 0)
}

export function getColomboMinutesOfDay(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date)
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0")
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0")
  return (hour % 24) * 60 + minute
}

export function evaluateCheckInStatus(
  checkInDate: Date,
  schedule: WorkSchedule | null
): "Present" | "Late" {
  const startMinutes = parseTimeToMinutes(schedule?.startTime ?? "09:00:00")
  const graceMinutes = schedule?.graceMinutes ?? 15
  const checkInMinutes = getColomboMinutesOfDay(checkInDate)
  return checkInMinutes > startMinutes + graceMinutes ? "Late" : "Present"
}

export function buildDailyAttendanceEntries({
  dateIso,
  todayIso,
  employees,
  recordedEntries,
  schedules,
  holidays,
  approvedLeaves,
}: {
  dateIso: string
  todayIso: string
  employees: AttendanceEmployee[]
  recordedEntries: AttendanceRecordItem[]
  schedules: WorkSchedule[]
  holidays: Holiday[]
  approvedLeaves: ApprovedLeaveSpan[]
}): AttendanceRecordItem[] {
  const byEmployeeId = new Map<string, AttendanceRecordItem>()
  for (const entry of recordedEntries) {
    if (entry.date === dateIso) {
      byEmployeeId.set(entry.employeeId, entry)
    }
  }

  const result: AttendanceRecordItem[] = []

  for (const emp of employees) {
    const existing = byEmployeeId.get(emp.id)
    const applicableHoliday = findApplicableHoliday(
      dateIso,
      emp.location,
      holidays
    )
    const approvedLeave = findApprovedLeave(emp.id, dateIso, approvedLeaves)

    if (existing) {
      // Ensure approved leave / applicable holiday never shows as Absent
      if (existing.status === "Absent") {
        if (approvedLeave) {
          result.push({
            ...existing,
            status: "On Leave",
            note: existing.note ?? approvedLeave.leaveType,
          })
          continue
        }
        if (applicableHoliday) {
          continue
        }
      }
      result.push(existing)
      continue
    }

    if (emp.status !== "Active" || emp.startDate > dateIso) {
      continue
    }

    if (approvedLeave) {
      result.push({
        id: `synthetic-leave-${emp.id}-${dateIso}`,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.name,
        role: emp.role,
        department: emp.department,
        location: emp.location,
        date: dateIso,
        checkIn: "—",
        checkOut: "—",
        checkInAt: null,
        checkOutAt: null,
        workHours: "—",
        workMinutes: null,
        method: "—",
        status: "On Leave",
        isHolidayExcluded: Boolean(applicableHoliday),
        isSynthetic: true,
        note: approvedLeave.leaveType,
      })
      continue
    }

    if (applicableHoliday) {
      // Applicable Sri Lankan holiday does NOT count as employee absence
      continue
    }

    const schedule = resolveEmployeeSchedule(emp, schedules)
    if (!isScheduledWorkDay(dateIso, schedule)) {
      // Non-working day per work schedule does NOT count as absence
      continue
    }

    if (dateIso <= todayIso) {
      result.push({
        id: `synthetic-absent-${emp.id}-${dateIso}`,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.name,
        role: emp.role,
        department: emp.department,
        location: emp.location,
        date: dateIso,
        checkIn: "—",
        checkOut: "—",
        checkInAt: null,
        checkOutAt: null,
        workHours: "—",
        workMinutes: null,
        method: "—",
        status: "Absent",
        isHolidayExcluded: false,
        isSynthetic: true,
      })
    }
  }

  return result
}
