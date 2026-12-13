"use server"

import type { SupabaseClient } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"
import {
  findApplicableHoliday,
  isScheduledWorkDay,
  resolveEmployeeSchedule,
} from "@/lib/attendance/evaluation"
import { loadWorkSchedules } from "@/lib/attendance/schedules"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { hasCapability } from "@/lib/auth/permissions"
import { requireApiAuth } from "@/lib/auth/server"
import { getColomboTodayIso, loadHolidays } from "@/lib/holidays/queries"
import {
  calculateScheduleAwareLeaveDays,
  doDateRangesOverlap,
} from "@/lib/leave/calculations"
import {
  LEAVE_TYPE_META,
  LEAVE_TYPES,
  type LeaveRequestItem,
  type LeaveStatus,
  type LeaveType,
} from "@/lib/leave/types"

interface EmployeeDbRow {
  id: string
  profile_id: string | null
  employee_code: string
  full_name: string
  department: string
  location: string
  job_title: string
  status: string
  work_schedule_id: string | null
}

interface LeaveRequestDbRow {
  id: string
  employee_id: string
  leave_type: string
  start_date: string
  end_date: string
  days_count: number | string
  excluded_holiday_names: string[] | null
  reason: string
  status: string
  submitted_at: string
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  cancelled_at: string | null
}

function revalidateLeaveRoutes() {
  revalidatePath("/leave")
  revalidatePath("/attendance")
  revalidatePath("/")
}

function isValidLeaveType(value: string): value is LeaveType {
  return (LEAVE_TYPES as readonly string[]).includes(value)
}

function mapLeaveRequestRow(
  row: LeaveRequestDbRow,
  employee: EmployeeDbRow,
  reviewerName?: string
): LeaveRequestItem {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: employee.employee_code,
    employeeName: employee.full_name,
    department: employee.department,
    location: employee.location,
    jobTitle: employee.job_title,
    leaveType: (isValidLeaveType(row.leave_type)
      ? row.leave_type
      : "Annual Leave") as LeaveType,
    startDate: row.start_date,
    endDate: row.end_date,
    daysCount: Number(row.days_count),
    excludedHolidays: row.excluded_holiday_names ?? [],
    reason: row.reason,
    status: row.status as LeaveStatus,
    submittedAt: row.submitted_at.slice(0, 10),
    reviewedById: row.reviewed_by ?? undefined,
    reviewedBy: reviewerName,
    reviewedAt: row.reviewed_at ? row.reviewed_at.slice(0, 10) : undefined,
    reviewNote: row.review_note ?? undefined,
    cancelledAt: row.cancelled_at ? row.cancelled_at.slice(0, 10) : undefined,
  }
}

async function syncLeaveBalanceIdempotent(
  supabase: SupabaseClient,
  employeeId: string,
  leaveYear: number,
  leaveType: LeaveType
) {
  const { data: reqs } = await supabase
    .from("leave_requests")
    .select("days_count, status, start_date")
    .eq("employee_id", employeeId)
    .eq("leave_type", leaveType)
    .gte("start_date", `${leaveYear}-01-01`)
    .lte("start_date", `${leaveYear}-12-31`)
    .in("status", ["Approved", "Pending"])
    .returns<Array<{ days_count: number | string; status: string; start_date: string }>>()

  let usedDays = 0
  let pendingDays = 0
  for (const r of reqs ?? []) {
    const days = Number(r.days_count) || 0
    if (r.status === "Approved") usedDays += days
    else if (r.status === "Pending") pendingDays += days
  }

  const { data: existing } = await supabase
    .from("leave_balances")
    .select("allocated_days")
    .eq("employee_id", employeeId)
    .eq("leave_year", leaveYear)
    .eq("leave_type", leaveType)
    .maybeSingle<{ allocated_days: number | string }>()

  let allocatedDays = existing ? Number(existing.allocated_days) : null
  if (allocatedDays === null) {
    const { data: policy } = await supabase
      .from("leave_policies")
      .select("default_annual_allowance")
      .eq("leave_type", leaveType)
      .eq("status", "Active")
      .maybeSingle<{ default_annual_allowance: number | string | null }>()

    allocatedDays =
      policy?.default_annual_allowance !== null &&
      policy?.default_annual_allowance !== undefined
        ? Number(policy.default_annual_allowance)
        : LEAVE_TYPE_META[leaveType].defaultAllowance ?? 0
  }

  await supabase.from("leave_balances").upsert(
    {
      employee_id: employeeId,
      leave_year: leaveYear,
      leave_type: leaveType,
      allocated_days: allocatedDays,
      used_days: usedDays,
      pending_days: pendingDays,
    },
    { onConflict: "employee_id,leave_year,leave_type" }
  )
}

async function syncAttendanceAfterLeaveApproval(
  supabase: SupabaseClient,
  employee: EmployeeDbRow,
  request: LeaveRequestDbRow,
  reviewerId: string
) {
  const todayIso = getColomboTodayIso()

  // 1. Convert any previously recorded Absent rows in the approved leave span to On Leave
  const { data: existingRows } = await supabase
    .from("attendance_records")
    .select("id, attendance_date, status, notes")
    .eq("employee_id", employee.id)
    .gte("attendance_date", request.start_date)
    .lte("attendance_date", request.end_date)
    .returns<
      Array<{
        id: string
        attendance_date: string
        status: string
        notes: string | null
      }>
    >()

  const existingByDate = new Map<string, { id: string; status: string }>()
  for (const row of existingRows ?? []) {
    existingByDate.set(row.attendance_date, { id: row.id, status: row.status })
    if (row.status === "Absent") {
      await supabase
        .from("attendance_records")
        .update({
          status: "On Leave",
          notes: row.notes?.trim() ? row.notes : request.leave_type,
          recorded_by: reviewerId,
        })
        .eq("id", row.id)
    }
  }

  // 2. Ensure On Leave attendance records exist for past/today working days in the span
  if (request.start_date > todayIso) {
    return
  }

  const [{ schedules }, { holidays }] = await Promise.all([
    loadWorkSchedules(supabase),
    loadHolidays(supabase),
  ])

  const schedule = resolveEmployeeSchedule(
    { workScheduleId: employee.work_schedule_id, location: employee.location },
    schedules
  )

  const upperBound =
    request.end_date <= todayIso ? request.end_date : todayIso

  const [sy, sm, sd] = request.start_date.split("-").map(Number)
  const [ey, em, ed] = upperBound.split("-").map(Number)
  const current = new Date(Date.UTC(sy, sm - 1, sd))
  const end = new Date(Date.UTC(ey, em - 1, ed))

  const rowsToInsert: Array<{
    employee_id: string
    work_schedule_id: string | null
    attendance_date: string
    verification_method: "System"
    status: "On Leave"
    location: string
    is_holiday_excluded: boolean
    notes: string
    recorded_by: string
  }> = []

  while (current <= end) {
    const dateIso = current.toISOString().slice(0, 10)
    if (!existingByDate.has(dateIso)) {
      const applicableHoliday = findApplicableHoliday(
        dateIso,
        employee.location,
        holidays
      )
      if (!applicableHoliday && isScheduledWorkDay(dateIso, schedule)) {
        rowsToInsert.push({
          employee_id: employee.id,
          work_schedule_id: schedule?.id ?? null,
          attendance_date: dateIso,
          verification_method: "System",
          status: "On Leave",
          location: employee.location,
          is_holiday_excluded: false,
          notes: request.leave_type,
          recorded_by: reviewerId,
        })
      }
    }
    current.setUTCDate(current.getUTCDate() + 1)
  }

  if (rowsToInsert.length > 0) {
    await supabase
      .from("attendance_records")
      .upsert(rowsToInsert, {
        onConflict: "employee_id,attendance_date",
        ignoreDuplicates: true,
      })
  }
}

export async function submitLeaveRequestAction(input: {
  employeeId: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
}): Promise<ActionResult<LeaveRequestItem>> {
  try {
    const { user, supabase } = await requireApiAuth()

    if (!isValidLeaveType(input.leaveType)) {
      return { ok: false, error: "Invalid leave type.", status: 400 }
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)
    ) {
      return { ok: false, error: "Valid start and end dates are required.", status: 400 }
    }
    if (input.endDate < input.startDate) {
      return {
        ok: false,
        error: "End date cannot be earlier than start date.",
        status: 400,
      }
    }
    const reason = input.reason.trim()
    if (!reason) {
      return {
        ok: false,
        error: "Please provide a brief reason for your leave request.",
        status: 400,
      }
    }

    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, location, job_title, status, work_schedule_id"
      )
      .eq("id", input.employeeId)
      .maybeSingle<EmployeeDbRow>()

    if (empError || !employee) {
      return { ok: false, error: "Employee record not found.", status: 400 }
    }
    if (employee.status !== "Active") {
      return {
        ok: false,
        error: "Inactive employees cannot submit new leave requests.",
        status: 400,
      }
    }

    const isSelf = Boolean(employee.profile_id && employee.profile_id === user.id)
    const canManageScope = hasCapability(user, "leave:approve", {
      department: employee.department,
      location: employee.location,
    })

    if (!isSelf && !canManageScope) {
      return {
        ok: false,
        error: "You do not have permission to submit leave for this employee.",
        status: 403,
      }
    }

    const [{ schedules }, { holidays }, { data: existingRequests }] =
      await Promise.all([
        loadWorkSchedules(supabase),
        loadHolidays(supabase),
        supabase
          .from("leave_requests")
          .select("id, start_date, end_date, leave_type, days_count, status")
          .eq("employee_id", employee.id)
          .in("status", ["Pending", "Approved"])
          .returns<
            Array<{
              id: string
              start_date: string
              end_date: string
              leave_type: string
              days_count: number | string
              status: string
            }>
          >(),
      ])

    const schedule = resolveEmployeeSchedule(
      { workScheduleId: employee.work_schedule_id, location: employee.location },
      schedules
    )
    const workDays = schedule?.workDays?.length
      ? schedule.workDays
      : [1, 2, 3, 4, 5]

    const calculation = calculateScheduleAwareLeaveDays({
      startDate: input.startDate,
      endDate: input.endDate,
      holidays,
      location: employee.location,
      workDays,
    })

    if (calculation.daysCount <= 0) {
      return {
        ok: false,
        error:
          "Selected range only contains non-working days or Sri Lankan holidays. Choose at least one working day.",
        status: 400,
      }
    }

    const overlapping = (existingRequests ?? []).find((req) =>
      doDateRangesOverlap(
        input.startDate,
        input.endDate,
        req.start_date,
        req.end_date
      )
    )
    if (overlapping) {
      return {
        ok: false,
        error: `This request overlaps with an existing ${overlapping.status.toLowerCase()} leave (${overlapping.start_date} to ${overlapping.end_date}).`,
        status: 400,
      }
    }

    const leaveYear = Number(input.startDate.slice(0, 4))

    if (input.leaveType !== "No-Pay Leave") {
      const [{ data: balanceRow }, { data: policyRow }] = await Promise.all([
        supabase
          .from("leave_balances")
          .select("allocated_days")
          .eq("employee_id", employee.id)
          .eq("leave_year", leaveYear)
          .eq("leave_type", input.leaveType)
          .maybeSingle<{ allocated_days: number | string }>(),
        supabase
          .from("leave_policies")
          .select("default_annual_allowance")
          .eq("leave_type", input.leaveType)
          .eq("status", "Active")
          .maybeSingle<{ default_annual_allowance: number | string | null }>(),
      ])

      const allocated = balanceRow
        ? Number(balanceRow.allocated_days)
        : policyRow?.default_annual_allowance !== null &&
          policyRow?.default_annual_allowance !== undefined
        ? Number(policyRow.default_annual_allowance)
        : LEAVE_TYPE_META[input.leaveType].defaultAllowance ?? 0

      const committed = (existingRequests ?? [])
        .filter(
          (r) =>
            r.leave_type === input.leaveType &&
            Number(r.start_date.slice(0, 4)) === leaveYear
        )
        .reduce((sum, r) => sum + Number(r.days_count), 0)

      const remaining = Math.max(0, allocated - committed)
      if (calculation.daysCount > remaining) {
        return {
          ok: false,
          error: `Requested ${calculation.daysCount} days exceeds available ${input.leaveType} balance (${remaining} days remaining).`,
          status: 400,
        }
      }
    }

    const { data: inserted, error: insertError } = await supabase
      .from("leave_requests")
      .insert({
        employee_id: employee.id,
        leave_type: input.leaveType,
        start_date: input.startDate,
        end_date: input.endDate,
        days_count: calculation.daysCount,
        excluded_holiday_names: calculation.excludedHolidays,
        reason,
        status: "Pending",
      })
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .single<LeaveRequestDbRow>()

    if (insertError || !inserted) {
      return {
        ok: false,
        error: insertError?.message ?? "Failed to submit leave request.",
        status: 400,
      }
    }

    if (canManageScope) {
      await syncLeaveBalanceIdempotent(
        supabase,
        employee.id,
        leaveYear,
        input.leaveType
      )
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "leave.submitted",
      entity_type: "leave_requests",
      entity_id: inserted.id,
      metadata: {
        employee_id: employee.id,
        leave_type: inserted.leave_type,
        start_date: inserted.start_date,
        end_date: inserted.end_date,
        days_count: Number(inserted.days_count),
      },
    })

    revalidateLeaveRoutes()
    return {
      ok: true,
      data: mapLeaveRequestRow(inserted, employee),
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function reviewLeaveRequestAction(input: {
  requestId: string
  decision: "Approved" | "Rejected"
  reviewNote?: string
}): Promise<ActionResult<LeaveRequestItem>> {
  try {
    const { user, supabase } = await requireApiAuth()

    if (input.decision !== "Approved" && input.decision !== "Rejected") {
      return { ok: false, error: "Invalid leave decision.", status: 400 }
    }

    const note = input.reviewNote?.trim() ?? ""
    if (input.decision === "Rejected" && !note) {
      return {
        ok: false,
        error: "Please enter a brief reason for rejecting this request.",
        status: 400,
      }
    }

    const { data: existing, error: reqError } = await supabase
      .from("leave_requests")
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .eq("id", input.requestId)
      .maybeSingle<LeaveRequestDbRow>()

    if (reqError || !existing) {
      return { ok: false, error: "Leave request not found.", status: 400 }
    }

    if (existing.status !== "Pending") {
      return {
        ok: false,
        error: `This request has already been ${existing.status.toLowerCase()}.`,
        status: 400,
      }
    }

    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, location, job_title, status, work_schedule_id"
      )
      .eq("id", existing.employee_id)
      .maybeSingle<EmployeeDbRow>()

    if (empError || !employee) {
      return { ok: false, error: "Employee record not found.", status: 400 }
    }

    if (
      !hasCapability(user, "leave:approve", {
        department: employee.department,
        location: employee.location,
      })
    ) {
      return {
        ok: false,
        error: "You do not have permission to review leave for this employee.",
        status: 403,
      }
    }

    if (employee.profile_id === user.id && user.role !== "Admin") {
      return {
        ok: false,
        error: "HR Managers cannot approve or reject their own leave requests.",
        status: 403,
      }
    }

    const nowIso = new Date().toISOString()
    const { data: updated, error: updateError } = await supabase
      .from("leave_requests")
      .update({
        status: input.decision,
        reviewed_by: user.id,
        reviewed_at: nowIso,
        review_note: note || null,
      })
      .eq("id", existing.id)
      .eq("status", "Pending")
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .single<LeaveRequestDbRow>()

    if (updateError || !updated) {
      return {
        ok: false,
        error:
          updateError?.message ??
          "Failed to update leave request. It may have already been reviewed.",
        status: 400,
      }
    }

    const leaveYear = Number(updated.start_date.slice(0, 4))
    const leaveType = isValidLeaveType(updated.leave_type)
      ? updated.leave_type
      : "Annual Leave"

    await syncLeaveBalanceIdempotent(
      supabase,
      employee.id,
      leaveYear,
      leaveType
    )

    if (input.decision === "Approved") {
      await syncAttendanceAfterLeaveApproval(
        supabase,
        employee,
        updated,
        user.id
      )
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action:
        input.decision === "Approved" ? "leave.approved" : "leave.rejected",
      entity_type: "leave_requests",
      entity_id: updated.id,
      metadata: {
        employee_id: employee.id,
        leave_type: updated.leave_type,
        start_date: updated.start_date,
        end_date: updated.end_date,
        days_count: Number(updated.days_count),
        review_note: note || null,
      },
    })

    revalidateLeaveRoutes()
    return {
      ok: true,
      data: mapLeaveRequestRow(updated, employee, user.fullName),
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function cancelLeaveRequestAction(
  requestId: string
): Promise<ActionResult<LeaveRequestItem>> {
  try {
    const { user, supabase } = await requireApiAuth()

    const { data: existing, error: reqError } = await supabase
      .from("leave_requests")
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .eq("id", requestId)
      .maybeSingle<LeaveRequestDbRow>()

    if (reqError || !existing) {
      return { ok: false, error: "Leave request not found.", status: 400 }
    }

    if (existing.status !== "Pending") {
      return {
        ok: false,
        error: "Only pending leave requests can be cancelled.",
        status: 400,
      }
    }

    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select(
        "id, profile_id, employee_code, full_name, department, location, job_title, status, work_schedule_id"
      )
      .eq("id", existing.employee_id)
      .maybeSingle<EmployeeDbRow>()

    if (empError || !employee) {
      return { ok: false, error: "Employee record not found.", status: 400 }
    }

    const isSelf = Boolean(employee.profile_id && employee.profile_id === user.id)
    const canManageScope = hasCapability(user, "leave:approve", {
      department: employee.department,
      location: employee.location,
    })

    if (!isSelf && !canManageScope) {
      return {
        ok: false,
        error: "You do not have permission to cancel this leave request.",
        status: 403,
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from("leave_requests")
      .update({
        status: "Cancelled",
        cancelled_at: new Date().toISOString(),
        reviewed_by: null,
        reviewed_at: null,
        review_note: null,
      })
      .eq("id", existing.id)
      .eq("status", "Pending")
      .select(
        "id, employee_id, leave_type, start_date, end_date, days_count, excluded_holiday_names, reason, status, submitted_at, reviewed_by, reviewed_at, review_note, cancelled_at"
      )
      .single<LeaveRequestDbRow>()

    if (updateError || !updated) {
      return {
        ok: false,
        error: updateError?.message ?? "Failed to cancel leave request.",
        status: 400,
      }
    }

    if (canManageScope) {
      const leaveYear = Number(updated.start_date.slice(0, 4))
      const leaveType = isValidLeaveType(updated.leave_type)
        ? updated.leave_type
        : "Annual Leave"
      await syncLeaveBalanceIdempotent(
        supabase,
        employee.id,
        leaveYear,
        leaveType
      )
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: user.id,
      actor_role: user.role,
      action: "leave.cancelled",
      entity_type: "leave_requests",
      entity_id: updated.id,
      metadata: {
        employee_id: employee.id,
        leave_type: updated.leave_type,
        start_date: updated.start_date,
        end_date: updated.end_date,
      },
    })

    revalidateLeaveRoutes()
    return {
      ok: true,
      data: mapLeaveRequestRow(updated, employee),
    }
  } catch (err) {
    return toActionError(err)
  }
}
