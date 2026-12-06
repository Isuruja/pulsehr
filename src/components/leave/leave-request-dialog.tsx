"use client"

import { useMemo, useState } from "react"
import { CalendarDays, Info } from "lucide-react"
import { ModalDialog } from "@/components/employees/employee-modal"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import {
  calculateLeaveDays,
  leaveTypes,
  type EmployeeLeaveProfile,
  type LeaveType,
} from "@/lib/mock-leave"

export interface LeaveRequestFormValues {
  leaveType: LeaveType
  startDate: string
  endDate: string
  daysCount: number
  excludedHolidays: string[]
  reason: string
}

export function LeaveRequestDialog({
  open,
  onClose,
  profile,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  profile: EmployeeLeaveProfile
  onSubmit: (values: LeaveRequestFormValues) => void
}) {
  const [leaveType, setLeaveType] = useState<LeaveType>("Annual Leave")
  const [startDate, setStartDate] = useState("2026-12-14")
  const [endDate, setEndDate] = useState("2026-12-15")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)

  const calculation = useMemo(
    () => calculateLeaveDays(startDate, endDate),
    [startDate, endDate]
  )

  const selectedBalance = useMemo(() => {
    if (leaveType === "No-Pay Leave") return null
    const found = profile.balances.find((b) => b.type === leaveType)
    if (!found) return null
    return Math.max(0, found.allocated - found.used - found.pending)
  }, [leaveType, profile.balances])

  const exceedsBalance =
    selectedBalance !== null && calculation.daysCount > selectedBalance

  const handleClose = () => {
    setError(null)
    onClose()
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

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
        "Selected range only contains weekends or public holidays. Choose at least one working day."
      )
      return
    }
    if (exceedsBalance) {
      setError(
        `Requested ${calculation.daysCount} days exceeds your available ${leaveType} balance (${selectedBalance} days). Use No-Pay Leave or adjust dates.`
      )
      return
    }
    if (!reason.trim()) {
      setError("Please provide a brief reason for your leave request.")
      return
    }

    onSubmit({
      leaveType,
      startDate,
      endDate,
      daysCount: calculation.daysCount,
      excludedHolidays: calculation.excludedHolidays,
      reason: reason.trim(),
    })

    setReason("")
    setError(null)
    onClose()
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="New leave request"
      description={`Submitting as ${profile.employeeName} (${profile.employeeCode})`}
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
          >
            {leaveTypes.map((type) => (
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
                ? ` · ${calculation.weekendDays} weekend ${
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
          />
        </Field>

        {error ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit">Submit request</Button>
        </div>
      </form>
    </ModalDialog>
  )
}
