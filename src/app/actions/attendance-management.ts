"use server"

import crypto from "node:crypto"
import { revalidatePath } from "next/cache"
import { hasCapability } from "@/lib/auth/permissions"
import { requireApiAuth } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { evaluateCheckInStatus, resolveEmployeeSchedule } from "@/lib/attendance/evaluation"
import { formatColomboTime, formatWorkMinutes } from "@/lib/attendance/queries"
import { loadWorkSchedules } from "@/lib/attendance/schedules"
import type { AttendanceRecordItem } from "@/lib/attendance/types"
import { getColomboTodayIso } from "@/lib/holidays/queries"
import type { AttendanceStatus } from "@/lib/mock-attendance"

interface TargetEmployeeRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  job_title: string
  location: string
  status: string
  work_schedule_id: string | null
}

interface ExistingAttendanceRow {
  id: string
  employee_id: string
  attendance_date: string
  check_in_at: string | null
  check_out_at: string | null
  work_minutes: number | null
  verification_method: string
  status: string
  location: string
  is_holiday_excluded: boolean
  notes: string | null
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex")
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex")
  return `scrypt:${salt}:${derived}`
}

function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(":")
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false
  }
  const [, salt, expectedHex] = parts
  const actualBuf = crypto.scryptSync(pin, salt, 32)
  const expectedBuf = Buffer.from(expectedHex, "hex")
  if (actualBuf.length !== expectedBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf)
}

function canRecordForEmployee(
  user: Awaited<ReturnType<typeof requireApiAuth>>["user"],
  employee: TargetEmployeeRow
): boolean {
  if (employee.profile_id && employee.profile_id === user.id) {
    return true
  }
  return hasCapability(user, "attendance:write", {
    department: employee.department,
    location: employee.location,
  })
}

function mapAttendanceRowToItem(
  row: ExistingAttendanceRow,
  employee: TargetEmployeeRow
): AttendanceRecordItem {
  const hasCheckIn = Boolean(row.check_in_at)
  const hasCheckOut = Boolean(row.check_out_at)
  return {
    id: row.id,
    employeeId: employee.id,
    employeeCode: employee.employee_code,
    name: employee.full_name,
    role: employee.job_title,
    department: employee.department,
    location: row.location || employee.location,
    date: row.attendance_date,
    checkIn: formatColomboTime(row.check_in_at),
    checkOut: formatColomboTime(row.check_out_at),
    checkInAt: row.check_in_at,
    checkOutAt: row.check_out_at,
    workHours: formatWorkMinutes(row.work_minutes, hasCheckIn, hasCheckOut),
    workMinutes: row.work_minutes,
    method: !hasCheckIn
      ? "—"
      : row.verification_method === "Face" ||
          row.verification_method === "PIN" ||
          row.verification_method === "System"
        ? row.verification_method
        : "PIN",
    status: (row.status as AttendanceStatus) || "Present",
    isHolidayExcluded: row.is_holiday_excluded,
    note: row.notes,
  }
}

export async function setEmployeePinAction(input: {
  employeeId: string
  pin: string
}): Promise<ActionResult<{ pinConfigured: boolean }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    const trimmed = input.pin.trim()

    if (!/^\d{4}$/.test(trimmed)) {
      return {
        ok: false,
        error: "PIN must be exactly 4 digits.",
        status: 400,
      }
    }

    const { data: emp } = await supabase
      .from("employees")
      .select("id, profile_id")
      .eq("id", input.employeeId)
      .maybeSingle<{ id: string; profile_id: string | null }>()

    if (!emp) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    if (user.role !== "Admin" && emp.profile_id !== user.id) {
      return {
        ok: false,
        error: "Only the employee or an Admin can update check-in PINs.",
        status: 403,
      }
    }

    const { error } = await supabase
      .from("employee_check_in_credentials")
      .upsert(
        {
          employee_id: emp.id,
          pin_hash: hashPin(trimmed),
          pin_updated_at: new Date().toISOString(),
        },
        { onConflict: "employee_id" }
      )

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    revalidatePath("/attendance")
    revalidatePath("/settings")
    return { ok: true, data: { pinConfigured: true } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function saveFaceConsentAction(input: {
  employeeId: string
  granted: boolean
}): Promise<ActionResult<{ faceConsentGiven: boolean }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    const { data: emp } = await supabase
      .from("employees")
      .select("id, profile_id")
      .eq("id", input.employeeId)
      .maybeSingle<{ id: string; profile_id: string | null }>()

    if (!emp) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    if (user.role !== "Admin" && emp.profile_id !== user.id) {
      return {
        ok: false,
        error: "Only the employee or an Admin can manage face verification consent.",
        status: 403,
      }
    }

    const nowIso = new Date().toISOString()
    const { error } = await supabase
      .from("employee_check_in_credentials")
      .upsert(
        {
          employee_id: emp.id,
          face_consent_given: input.granted,
          face_consent_at: input.granted ? nowIso : null,
          face_consent_revoked_at: input.granted ? null : nowIso,
          face_template_encrypted: input.granted ? undefined : null,
        },
        { onConflict: "employee_id" }
      )

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    revalidatePath("/attendance")
    return { ok: true, data: { faceConsentGiven: input.granted } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function recordAttendanceAction(input: {
  employeeId: string
  action: "check-in" | "check-out"
  method: "Face" | "PIN"
  pin?: string
  consentGranted?: boolean
}): Promise<ActionResult<AttendanceRecordItem>> {
  try {
    const { user, supabase } = await requireApiAuth()

    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, job_title, location, status, work_schedule_id"
      )
      .eq("id", input.employeeId)
      .maybeSingle<TargetEmployeeRow>()

    if (empError || !employee) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    if (!canRecordForEmployee(user, employee)) {
      return {
        ok: false,
        error: "You do not have permission to record attendance for this employee.",
        status: 403,
      }
    }

    if (employee.status !== "Active") {
      return {
        ok: false,
        error: `${employee.full_name} is inactive and cannot record new attendance.`,
        status: 400,
      }
    }

    // Verification checks
    if (input.method === "PIN") {
      const trimmedPin = (input.pin ?? "").trim()
      if (!/^\d{4}$/.test(trimmedPin)) {
        return {
          ok: false,
          error: "Enter a valid 4-digit employee PIN.",
          status: 400,
        }
      }

      const { data: cred } = await supabase
        .from("employee_check_in_credentials")
        .select("pin_hash")
        .eq("employee_id", employee.id)
        .maybeSingle<{ pin_hash: string | null }>()

      const isSelfService = employee.profile_id === user.id
      if (cred?.pin_hash) {
        if (!verifyPinHash(trimmedPin, cred.pin_hash)) {
          return {
            ok: false,
            error: `Incorrect PIN for ${employee.full_name}. Check your 4-digit PIN and try again.`,
            status: 400,
          }
        }
      } else if (isSelfService) {
        return {
          ok: false,
          error:
            "No 4-digit PIN is configured for your profile yet. Set your PIN below before checking in with PIN.",
          status: 400,
        }
      }
    } else if (input.method === "Face") {
      if (!input.consentGranted) {
        return {
          ok: false,
          error:
            "Explicit consent is required before webcam verification, or switch to PIN.",
          status: 400,
        }
      }

      if (employee.profile_id === user.id || user.role === "Admin") {
        await supabase.from("employee_check_in_credentials").upsert(
          {
            employee_id: employee.id,
            face_consent_given: true,
            face_consent_at: new Date().toISOString(),
            face_consent_revoked_at: null,
          },
          { onConflict: "employee_id" }
        )
      }
    }

    const now = new Date()
    const todayIso = getColomboTodayIso(now)
    const nowIso = now.toISOString()

    // Check existing record for today to prevent duplicates
    const { data: existing, error: existingErr } = await supabase
      .from("attendance_records")
      .select(
        "id, employee_id, attendance_date, check_in_at, check_out_at, work_minutes, verification_method, status, location, is_holiday_excluded, notes"
      )
      .eq("employee_id", employee.id)
      .eq("attendance_date", todayIso)
      .maybeSingle<ExistingAttendanceRow>()

    if (existingErr) {
      return { ok: false, error: existingErr.message, status: 400 }
    }

    if (input.action === "check-in") {
      if (existing?.check_in_at) {
        return {
          ok: false,
          error: `${employee.full_name} is already checked in today at ${formatColomboTime(existing.check_in_at)}.`,
          status: 400,
        }
      }

      const { schedules } = await loadWorkSchedules(supabase)
      const schedule = resolveEmployeeSchedule(
        {
          workScheduleId: employee.work_schedule_id,
          location: employee.location,
        },
        schedules
      )
      const status = evaluateCheckInStatus(now, schedule)

      if (existing) {
        // Update an existing placeholder (e.g., if a record existed without check_in_at)
        const { data: updated, error: updateErr } = await supabase
          .from("attendance_records")
          .update({
            work_schedule_id: schedule?.id ?? employee.work_schedule_id,
            check_in_at: nowIso,
            verification_method: input.method,
            status,
            location: employee.location,
            recorded_by: user.id,
          })
          .eq("id", existing.id)
          .select(
            "id, employee_id, attendance_date, check_in_at, check_out_at, work_minutes, verification_method, status, location, is_holiday_excluded, notes"
          )
          .single<ExistingAttendanceRow>()

        if (updateErr || !updated) {
          return {
            ok: false,
            error: updateErr?.message ?? "Failed to record check-in.",
            status: 400,
          }
        }

        revalidatePath("/attendance")
        revalidatePath("/")
        return { ok: true, data: mapAttendanceRowToItem(updated, employee) }
      }

      const { data: inserted, error: insertErr } = await supabase
        .from("attendance_records")
        .insert({
          employee_id: employee.id,
          work_schedule_id: schedule?.id ?? employee.work_schedule_id,
          attendance_date: todayIso,
          check_in_at: nowIso,
          verification_method: input.method,
          status,
          location: employee.location,
          recorded_by: user.id,
        })
        .select(
          "id, employee_id, attendance_date, check_in_at, check_out_at, work_minutes, verification_method, status, location, is_holiday_excluded, notes"
        )
        .single<ExistingAttendanceRow>()

      if (insertErr || !inserted) {
        if (insertErr?.code === "23505") {
          return {
            ok: false,
            error: `${employee.full_name} already has an attendance record for ${todayIso}.`,
            status: 400,
          }
        }
        return {
          ok: false,
          error: insertErr?.message ?? "Failed to record check-in.",
          status: 400,
        }
      }

      revalidatePath("/attendance")
      revalidatePath("/")
      return { ok: true, data: mapAttendanceRowToItem(inserted, employee) }
    }

    // Check-out
    if (!existing || !existing.check_in_at) {
      return {
        ok: false,
        error: `${employee.full_name} has not checked in today yet.`,
        status: 400,
      }
    }

    if (existing.check_out_at) {
      return {
        ok: false,
        error: `${employee.full_name} already checked out today at ${formatColomboTime(existing.check_out_at)}.`,
        status: 400,
      }
    }

    const { data: updated, error: updateErr } = await supabase
      .from("attendance_records")
      .update({
        check_out_at: nowIso,
      })
      .eq("id", existing.id)
      .select(
        "id, employee_id, attendance_date, check_in_at, check_out_at, work_minutes, verification_method, status, location, is_holiday_excluded, notes"
      )
      .single<ExistingAttendanceRow>()

    if (updateErr || !updated) {
      return {
        ok: false,
        error: updateErr?.message ?? "Failed to record check-out.",
        status: 400,
      }
    }

    revalidatePath("/attendance")
    revalidatePath("/")
    return { ok: true, data: mapAttendanceRowToItem(updated, employee) }
  } catch (err) {
    return toActionError(err)
  }
}
