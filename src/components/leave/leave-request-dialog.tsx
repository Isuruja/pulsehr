"use client"

import { useMemo, useState } from "react"
import { CalendarDays, Info } from "lucide-react"
import { ModalDialog } from "@/components/employees/employee-modal"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { calculateScheduleAwareLeaveDays } from "@/lib/leave/calculations"
import {
  LEAVE_TYPES,
  type EmployeeLeaveProfile,
  type LeaveType,
} from "@/lib/leave/types"
import type { Holiday } from "@/lib/mock-holidays"

export interface LeaveRequestFormValues {
  employeeId: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  reason: string
}

export function LeaveRequestDialog({
  open,
  onClose,
  profiles,
  defaultEmployeeId,
  canSelectEmployee,
  holidays,
  todayIso,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  profiles: EmployeeLeaveProfile[]
  defaultEmployeeId: string | null
  canSelectEmployee: boolean
  holidays: Holiday[]
  todayIso: string
  onSubmit: (values: LeaveRequestFormValues) => Promise<string | null>
}) {
  const activeProfiles = useMemo(
    () => profiles.filter((p) => p.status === "Active"),
    [profiles]
  )

  const initialEmployeeId =
    defaultEmployeeId ?? activeProfiles[0]?.employeeId ?? ""

  const [selectedEmployeeId, setSelectedEmployeeId] =
    useState<string>(initialEmployeeId)
  const [leaveType, setLeaveType] = useState<LeaveType>("Annual Leave")
  const [startDate, setStartDate] = useState(todayIso)
  const [endDate, setEndDate] = useState(todayIso)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const targetProfile = useMemo(
    () =>
      activeProfiles.find((p) => p.employeeId === selectedEmployeeId) ??
      activeProfiles[0] ??
      null,
    [activeProfiles, selectedEmployeeId]
  )

  const calculation = useMemo(
    () =>
      calculateScheduleAwareLeaveDays({
        startDate,
        endDate,
        holidays,
        location: targetProfile?.location ?? "All Staff",
        workDays: targetProfile?.workDays ?? [1, 2, 3, 4, 5],
      }),
    [startDate, endDate, holidays, targetProfile]
  )

  const selectedBalance = useMemo(() => {
    if (!targetProfile || leaveType === "No-Pay Leave") return null
    const found = targetProfile.balances.find((b) => b.type === leaveType)
    if (!found) return null
    return Math.max(0, found.allocated - found.used - found.pending)
  }, [leaveType, targetProfile])

  const exceedsBalance =
    selectedBalance !== null && calculation.daysCount > selectedBalance

  const handleClose = () => {
    if (isSubmitting) return
    setSelectedEmployeeId(initialEmployeeId)
    setStartDate(todayIso)
    setEndDate(todayIso)
    setError(null)
    onClose()
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!targetProfile) {
      setError("No active employee profile is available for this request.")
      return
    }
    if (!startDate || !endDate) {
      setError("Please select both a start date and an end date.")
      return
    }
    if (endDate < startDate) {
      setError("End date cannot be earlier than start date.")
      return
    }
    if (calculation.daysCount <= 0) {
      setError(
        "Selected range only contains non-working days or Sri Lankan holidays. Choose at least one working day."
      )
      return
    }
    if (exceedsBalance) {
      setError(
        `Requested ${calculation.daysCount} days exceeds available ${leaveType} balance (${selectedBalance} days). Use No-Pay Leave or adjust dates.`
      )
      return
    }
    if (!reason.trim()) {
      setError("Please provide a brief reason for your leave request.")
      return
    }

    setIsSubmitting(true)
    setError(null)
    const serverError = await onSubmit({
      employeeId: targetProfile.employeeId,
      leaveType,
      startDate,
      endDate,
      reason: reason.trim(),
    })
    setIsSubmitting(false)

    if (serverError) {
      setError(serverError)
      return
    }

    setReason("")
    setError(null)
    onClose()
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="New leave request"
      description={
        targetProfile
          ? `Submitting for ${targetProfile.employeeName} (${targetProfile.employeeCode})`
          : "No active employee profile found"
      }
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {canSelectEmployee && activeProfiles.length > 1 ? (
          <Field label="Employee" htmlFor="leave-employee">
            <NativeSelect
              id="leave-employee"
              value={targetProfile?.employeeId ?? ""}
              onChange={(e) => {
                setSelectedEmployeeId(e.target.value)
                setError(null)
              }}
              disabled={isSubmitting}
            >
              {activeProfiles.map((emp) => (
                <option key={emp.employeeId} value={emp.employeeId}>
                  {emp.employeeName} ({emp.employeeCode} · {emp.department})
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}

        <Field
          label="Leave type"
          htmlFor="leave-type"
          hint={
            selectedBalance !== null
              ? `Available balance: ${selectedBalance} working days`
              : "Unpaid leave — does not deduct from paid entitlements"
          }
        >
          <NativeSelect
            id="leave-type"
            value={leaveType}
            onChange={(e) => {
              setLeaveType(e.target.value as LeaveType)
              setError(null)
            }}
            disabled={isSubmitting}
          >
            {LEAVE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <FormGrid>
          <Field label="Start date" htmlFor="leave-start-date">
            <Input
              id="leave-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                const next = e.target.value
                setStartDate(next)
                if (endDate && next > endDate) {
                  setEndDate(next)
                }
                setError(null)
              }}
              disabled={isSubmitting}
              required
            />
          </Field>

          <Field label="End date" htmlFor="leave-end-date">
            <Input
              id="leave-end-date"
              type="date"
              min={startDate}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value)
                setError(null)
              }}
              disabled={isSubmitting}
              required
            />
          </Field>
        </FormGrid>

        <div className="rounded-lg border border-line bg-canvas p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium text-navy-900">
              <CalendarDays className="size-4 text-emerald" aria-hidden />
              Calculated duration
            </span>
            <span className="font-semibold text-navy-900">
              {calculation.daysCount}{" "}
              {calculation.daysCount === 1 ? "working day" : "working days"}
            </span>
          </div>

          <div className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {calculation.totalCalendarDays} calendar{" "}
              {calculation.totalCalendarDays === 1 ? "day" : "days"}
              {calculation.weekendDays > 0
                ? ` · ${calculation.weekendDays} non-working ${
                    calculation.weekendDays === 1 ? "day" : "days"
                  } excluded`
                : ""}
              {calculation.excludedHolidays.length > 0
                ? ` · Excludes ${calculation.excludedHolidays.join(", ")}`
                : " · Sri Lankan public holidays are automatically excluded"}
            </span>
          </div>

          {exceedsBalance ? (
            <p className="mt-2 text-xs font-medium text-danger">
              Exceeds remaining {leaveType} balance ({selectedBalance} days
              available).
            </p>
          ) : null}
        </div>

        <Field label="Reason" htmlFor="leave-reason">
          <Textarea
            id="leave-reason"
            rows={3}
            placeholder="Briefly describe the reason or coverage handoff..."
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setError(null)
            }}
            disabled={isSubmitting}
          />
        </Field>

        {error ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || !targetProfile}>
            {isSubmitting ? "Submitting..." : "Submit request"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  )
}
