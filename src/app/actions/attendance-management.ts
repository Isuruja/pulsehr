"use server"

import crypto from "node:crypto"
import { revalidatePath } from "next/cache"
import { hasCapability } from "@/lib/auth/permissions"
import { requireApiAuth } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import {
  cosineSimilarity,
  decryptFaceTemplate,
  encryptFaceTemplate,
  FACE_EMBEDDING_VERSION,
  FACE_SIMILARITY_THRESHOLD,
  type FaceChallengeType,
  type LivenessTelemetry,
  MAX_PIN_FAILED_ATTEMPTS,
  MIN_LIVENESS_FRAMES,
  MIN_LIVENESS_MOTION_SCORE,
  PIN_LOCKOUT_MINUTES,
  validateEmbeddingVector,
  validateLivenessTelemetry,
} from "@/lib/attendance/biometrics"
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
          pin_failed_attempts: 0,
          pin_locked_until: null,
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
    const { error } = input.granted
      ? await supabase
          .from("employee_check_in_credentials")
          .upsert(
            {
              employee_id: emp.id,
              face_consent_given: true,
              face_consent_at: nowIso,
              face_consent_revoked_at: null,
            },
            { onConflict: "employee_id" }
          )
      : await supabase
          .from("employee_check_in_credentials")
          .upsert(
            {
              employee_id: emp.id,
              face_consent_given: false,
              face_consent_at: null,
              face_consent_revoked_at: nowIso,
              face_embedding_version: null,
              face_template_encrypted: null,
              face_enrolled_at: null,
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

const CHALLENGE_TYPES: FaceChallengeType[] = [
  "blink",
  "turn-left",
  "turn-right",
  "nod",
]

export async function issueFaceChallengeAction(input: {
  employeeId: string
}): Promise<
  ActionResult<{
    challengeId: string
    nonce: string
    challengeType: FaceChallengeType
    expiresAt: string
  }>
> {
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
        error: "You do not have permission to verify attendance for this employee.",
        status: 403,
      }
    }

    if (employee.status !== "Active") {
      return {
        ok: false,
        error: `${employee.full_name} is inactive.`,
        status: 400,
      }
    }

    const nonce = crypto.randomBytes(16).toString("hex")
    const challengeType =
      CHALLENGE_TYPES[crypto.randomInt(0, CHALLENGE_TYPES.length)]
    const expiresAt = new Date(Date.now() + 60_000).toISOString()

    const { data: created, error } = await supabase
      .from("face_verification_challenges")
      .insert({
        employee_id: employee.id,
        issued_by: user.id,
        nonce,
        challenge_type: challengeType,
        expires_at: expiresAt,
      })
      .select("id")
      .single<{ id: string }>()

    if (error || !created) {
      return {
        ok: false,
        error: error?.message ?? "Unable to issue liveness challenge.",
        status: 400,
      }
    }

    return {
      ok: true,
      data: {
        challengeId: created.id,
        nonce,
        challengeType,
        expiresAt,
      },
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function enrollFaceTemplateAction(input: {
  employeeId: string
  consentGranted: boolean
  embedding: number[]
  liveness: {
    frameCount: number
    motionScore: number
    qualityPassed: boolean
  }
}): Promise<ActionResult<{ faceEnrolled: boolean }>> {
  try {
    const { user, supabase } = await requireApiAuth()

    if (!input.consentGranted) {
      return {
        ok: false,
        error: "Explicit consent is required before enrolling a face template.",
        status: 400,
      }
    }

    const { data: emp } = await supabase
      .from("employees")
      .select("id, profile_id, status")
      .eq("id", input.employeeId)
      .maybeSingle<{ id: string; profile_id: string | null; status: string }>()

    if (!emp) {
      return { ok: false, error: "Employee not found.", status: 400 }
    }

    if (emp.status !== "Active") {
      return { ok: false, error: "Employee is inactive.", status: 400 }
    }

    if (user.role !== "Admin" && emp.profile_id !== user.id) {
      return {
        ok: false,
        error: "Only the employee or an Admin can enroll face verification.",
        status: 403,
      }
    }

    if (
      !input.liveness?.qualityPassed ||
      input.liveness.frameCount < MIN_LIVENESS_FRAMES ||
      input.liveness.motionScore < MIN_LIVENESS_MOTION_SCORE
    ) {
      return {
        ok: false,
        error:
          "Live webcam quality and motion checks failed during enrollment. Ensure good lighting and slight natural movement.",
        status: 400,
      }
    }

    const normalized = validateEmbeddingVector(input.embedding)
    if (!normalized) {
      return {
        ok: false,
        error: "Invalid face embedding vector received.",
        status: 400,
      }
    }

    const encryptedTemplate = encryptFaceTemplate(
      normalized,
      emp.id,
      FACE_EMBEDDING_VERSION
    )
    const nowIso = new Date().toISOString()

    const { error } = await supabase
      .from("employee_check_in_credentials")
      .upsert(
        {
          employee_id: emp.id,
          face_consent_given: true,
          face_consent_at: nowIso,
          face_consent_revoked_at: null,
          face_embedding_version: FACE_EMBEDDING_VERSION,
          face_template_encrypted: encryptedTemplate,
          face_enrolled_at: nowIso,
        },
        { onConflict: "employee_id" }
      )

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    revalidatePath("/attendance")
    return { ok: true, data: { faceEnrolled: true } }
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
  challengeId?: string
  nonce?: string
  embedding?: number[]
  liveness?: LivenessTelemetry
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
        .select("pin_hash, pin_failed_attempts, pin_locked_until")
        .eq("employee_id", employee.id)
        .maybeSingle<{
          pin_hash: string | null
          pin_failed_attempts: number
          pin_locked_until: string | null
        }>()

      if (!cred?.pin_hash) {
        return {
          ok: false,
          error:
            employee.profile_id === user.id
              ? "No 4-digit PIN is configured for your profile yet. Set your PIN below before checking in with PIN."
              : `No 4-digit PIN is configured for ${employee.full_name} yet.`,
          status: 400,
        }
      }

      if (cred.pin_locked_until) {
        const lockedUntilMs = new Date(cred.pin_locked_until).getTime()
        const remainingMs = lockedUntilMs - Date.now()
        if (Number.isFinite(lockedUntilMs) && remainingMs > 0) {
          const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60_000))
          return {
            ok: false,
            error: `PIN verification is temporarily locked after repeated failed attempts. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"} or use webcam verification.`,
            status: 403,
          }
        }
      }

      if (!verifyPinHash(trimmedPin, cred.pin_hash)) {
        const nextAttempts = (cred.pin_failed_attempts ?? 0) + 1
        const shouldLock = nextAttempts >= MAX_PIN_FAILED_ATTEMPTS
        const lockedUntilIso = shouldLock
          ? new Date(Date.now() + PIN_LOCKOUT_MINUTES * 60_000).toISOString()
          : null

        await supabase
          .from("employee_check_in_credentials")
          .update({
            pin_failed_attempts: nextAttempts,
            pin_locked_until: lockedUntilIso,
          })
          .eq("employee_id", employee.id)

        if (shouldLock) {
          return {
            ok: false,
            error: `Too many failed PIN attempts. PIN verification is locked for ${PIN_LOCKOUT_MINUTES} minutes.`,
            status: 403,
          }
        }

        const remaining = MAX_PIN_FAILED_ATTEMPTS - nextAttempts
        return {
          ok: false,
          error: `Incorrect PIN for ${employee.full_name}. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining before temporary lockout.`,
          status: 400,
        }
      }

      if ((cred.pin_failed_attempts ?? 0) > 0 || cred.pin_locked_until) {
        await supabase
          .from("employee_check_in_credentials")
          .update({
            pin_failed_attempts: 0,
            pin_locked_until: null,
          })
          .eq("employee_id", employee.id)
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

      if (!input.challengeId || !input.nonce) {
        return {
          ok: false,
          error:
            "A valid liveness challenge is required for webcam verification.",
          status: 400,
        }
      }

      const probeEmbedding = validateEmbeddingVector(input.embedding)
      if (!probeEmbedding) {
        return {
          ok: false,
          error:
            "Valid biometric face descriptor is required. Ensure your face is clearly visible or switch to PIN.",
          status: 400,
        }
      }

      const { data: challenge } = await supabase
        .from("face_verification_challenges")
        .select("id, employee_id, issued_by, nonce, challenge_type, expires_at, used_at")
        .eq("id", input.challengeId)
        .maybeSingle<{
          id: string
          employee_id: string
          issued_by: string
          nonce: string
          challenge_type: FaceChallengeType
          expires_at: string
          used_at: string | null
        }>()

      if (
        !challenge ||
        challenge.employee_id !== employee.id ||
        challenge.issued_by !== user.id ||
        challenge.used_at !== null
      ) {
        return {
          ok: false,
          error: "Liveness challenge is invalid or has already been used.",
          status: 400,
        }
      }

      const nonceMatches =
        challenge.nonce.length === input.nonce.length &&
        crypto.timingSafeEqual(
          Buffer.from(challenge.nonce, "utf8"),
          Buffer.from(input.nonce, "utf8")
        )
      if (!nonceMatches) {
        return {
          ok: false,
          error: "Liveness challenge verification failed.",
          status: 400,
        }
      }

      if (new Date(challenge.expires_at).getTime() <= Date.now()) {
        return {
          ok: false,
          error: "Liveness challenge expired. Start a new webcam check or use PIN.",
          status: 400,
        }
      }

      // Consume challenge atomically so it cannot be replayed
      const { data: consumed, error: consumeErr } = await supabase
        .from("face_verification_challenges")
        .update({ used_at: new Date().toISOString() })
        .eq("id", challenge.id)
        .is("used_at", null)
        .select("id")
        .maybeSingle<{ id: string }>()

      if (consumeErr || !consumed) {
        return {
          ok: false,
          error: "Liveness challenge could not be consumed. Please retry.",
          status: 400,
        }
      }

      const livenessCheck = validateLivenessTelemetry(
        input.liveness,
        challenge.challenge_type
      )
      if (!livenessCheck.ok) {
        return { ok: false, error: livenessCheck.reason, status: 400 }
      }

      const { data: cred } = await supabase
        .from("employee_check_in_credentials")
        .select(
          "face_consent_given, face_embedding_version, face_template_encrypted"
        )
        .eq("employee_id", employee.id)
        .maybeSingle<{
          face_consent_given: boolean
          face_embedding_version: string | null
          face_template_encrypted: string | null
        }>()

      if (!cred?.face_consent_given || !cred.face_template_encrypted) {
        return {
          ok: false,
          error:
            "No enrolled face template found for this employee. Enroll your face first or use PIN fallback.",
          status: 400,
        }
      }

      if (cred.face_embedding_version !== FACE_EMBEDDING_VERSION) {
        return {
          ok: false,
          error:
            "Enrolled face template version is outdated. Please re-enroll your face or use PIN fallback.",
          status: 400,
        }
      }

      const storedEmbedding = decryptFaceTemplate(
        cred.face_template_encrypted,
        employee.id,
        cred.face_embedding_version
      )
      if (!storedEmbedding) {
        return {
          ok: false,
          error:
            "Stored face template could not be verified. Re-enroll your face or use PIN fallback.",
          status: 400,
        }
      }

      const similarity = cosineSimilarity(probeEmbedding, storedEmbedding)
      if (similarity < FACE_SIMILARITY_THRESHOLD) {
        return {
          ok: false,
          error:
            "Face verification did not match the enrolled profile. Improve lighting, look directly at the camera, or use PIN fallback.",
          status: 401,
        }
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
