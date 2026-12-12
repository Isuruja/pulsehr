"use client"

import { useState, useTransition } from "react"
import { CalendarClock, Plus } from "lucide-react"
import {
  assignEmployeeScheduleAction,
  createWorkScheduleAction,
  toggleWorkScheduleStatusAction,
} from "@/app/actions/schedule-management"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Status } from "@/components/ui/status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatWorkDaysSummary } from "@/lib/attendance/evaluation"
import type { AttendanceEmployee, WorkSchedule } from "@/lib/attendance/types"

const WEEKDAY_OPTIONS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
] as const

export function WorkSchedulesPanel({
  schedules,
  employees,
  canManageSchedules,
  canAssignSchedules,
  onSchedulesChange,
  onEmployeeScheduleAssigned,
}: {
  schedules: WorkSchedule[]
  employees: AttendanceEmployee[]
  canManageSchedules: boolean
  canAssignSchedules: boolean
  onSchedulesChange: (next: WorkSchedule[]) => void
  onEmployeeScheduleAssigned: (
    employeeId: string,
    workScheduleId: string | null
  ) => void
}) {
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [name, setName] = useState("")
  const [location, setLocation] = useState("Colombo HQ")
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [startTime, setStartTime] = useState("08:45")
  const [endTime, setEndTime] = useState("17:30")
  const [breakMinutes, setBreakMinutes] = useState("45")
  const [graceMinutes, setGraceMinutes] = useState("15")
  const [isDefault, setIsDefault] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: "error" | "success"
    message: string
  } | null>(null)
  const [isPending, startTransition] = useTransition()

  function toggleDay(day: number) {
    setWorkDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    )
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    startTransition(async () => {
      const res = await createWorkScheduleAction({
        name,
        location,
        workDays,
        startTime,
        endTime,
        breakMinutes: Number(breakMinutes) || 0,
        graceMinutes: Number(graceMinutes) || 0,
        isDefault,
      })

      if (!res.ok) {
        setFeedback({ type: "error", message: res.error })
        return
      }

      const nextList = isDefault
        ? schedules.map((s) => ({ ...s, isDefault: false }))
        : [...schedules]
      onSchedulesChange([res.data, ...nextList])
      setName("")
      setIsDefault(false)
      setShowCreateForm(false)
      setFeedback({
        type: "success",
        message: `Created schedule "${res.data.name}".`,
      })
    })
  }

  function handleToggleStatus(schedule: WorkSchedule) {
    setFeedback(null)
    const nextStatus = schedule.status === "Active" ? "Inactive" : "Active"
    startTransition(async () => {
      const res = await toggleWorkScheduleStatusAction({
        id: schedule.id,
        nextStatus,
      })
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error })
        return
      }
      onSchedulesChange(
        schedules.map((s) => (s.id === res.data.id ? res.data : s))
      )
      setFeedback({
        type: "success",
        message: `Schedule "${res.data.name}" marked ${res.data.status}.`,
      })
    })
  }

  function handleAssignSchedule(employeeId: string, workScheduleId: string) {
    setFeedback(null)
    const normalized = workScheduleId || null
    startTransition(async () => {
      const res = await assignEmployeeScheduleAction({
        employeeId,
        workScheduleId: normalized,
      })
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error })
        return
      }
      onEmployeeScheduleAssigned(res.data.employeeId, res.data.workScheduleId)
      setFeedback({
        type: "success",
        message: "Updated employee work schedule assignment.",
      })
    })
  }

  const activeSchedules = schedules.filter((s) => s.status === "Active")

  return (
    <div className="flex flex-col gap-6">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error"
              ? "rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              : "rounded-lg border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm text-emerald-hover"
          }
        >
          {feedback.message}
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-navy-900">
              <CalendarClock className="size-4 text-emerald" />
              Work schedules
            </CardTitle>
            <CardDescription>
              Shift hours, grace periods, and working days used to evaluate late
              check-ins and working-day absences.
            </CardDescription>
          </div>
          {canManageSchedules ? (
            <Button
              type="button"
              size="sm"
              variant={showCreateForm ? "outline" : "default"}
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <Plus className="size-4" />
              {showCreateForm ? "Cancel" : "Add schedule"}
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {showCreateForm && canManageSchedules ? (
            <form
              onSubmit={handleCreate}
              className="flex flex-col gap-4 rounded-lg border border-line bg-canvas p-4"
            >
              <FormGrid>
                <Field label="Schedule name" htmlFor="schedule-name">
                  <Input
                    id="schedule-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Colombo Tech Shift"
                    required
                  />
                </Field>
                <Field label="Location" htmlFor="schedule-location">
                  <Input
                    id="schedule-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Colombo HQ"
                    required
                  />
                </Field>
                <Field label="Start time" htmlFor="schedule-start">
                  <Input
                    id="schedule-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </Field>
                <Field label="End time" htmlFor="schedule-end">
                  <Input
                    id="schedule-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Break (minutes)" htmlFor="schedule-break">
                  <Input
                    id="schedule-break"
                    type="number"
                    min={0}
                    max={240}
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(e.target.value)}
                  />
                </Field>
                <Field label="Late grace (minutes)" htmlFor="schedule-grace">
                  <Input
                    id="schedule-grace"
                    type="number"
                    min={0}
                    max={180}
                    value={graceMinutes}
                    onChange={(e) => setGraceMinutes(e.target.value)}
                  />
                </Field>
              </FormGrid>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-navy-900">
                  Working days
                </span>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_OPTIONS.map((day) => {
                    const selected = workDays.includes(day.value)
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleDay(day.value)}
                        className={
                          selected
                            ? "rounded-md border border-navy-900 bg-navy-900 px-3 py-1 text-xs font-medium text-white"
                            : "rounded-md border border-line bg-surface px-3 py-1 text-xs font-medium text-muted-foreground hover:text-navy-900"
                        }
                      >
                        {day.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-navy-900">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="size-4 accent-emerald"
                />
                <span>Set as organization default schedule</span>
              </label>

              <div className="flex justify-end">
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : "Create schedule"}
                </Button>
              </div>
            </form>
          ) : null}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Schedule Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Work Days</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead className="text-right">Grace</TableHead>
                  <TableHead className="text-right">Break</TableHead>
                  <TableHead>Status</TableHead>
                  {canManageSchedules ? (
                    <TableHead className="text-right">Action</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManageSchedules ? 8 : 7}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      No work schedules configured yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  schedules.map((sch) => (
                    <TableRow key={sch.id}>
                      <TableCell className="font-medium text-navy-900">
                        <div className="flex items-center gap-2">
                          <span>{sch.name}</span>
                          {sch.isDefault ? (
                            <Badge variant="outline">Default</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>{sch.location}</TableCell>
                      <TableCell>{formatWorkDaysSummary(sch.workDays)}</TableCell>
                      <TableCell>
                        {sch.startTime} – {sch.endTime}
                      </TableCell>
                      <TableCell className="text-right">
                        {sch.graceMinutes} min
                      </TableCell>
                      <TableCell className="text-right">
                        {sch.breakMinutes} min
                      </TableCell>
                      <TableCell>
                        <Status
                          tone={
                            sch.status === "Active" ? "positive" : "neutral"
                          }
                        >
                          {sch.status}
                        </Status>
                      </TableCell>
                      {canManageSchedules ? (
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleToggleStatus(sch)}
                          >
                            {sch.status === "Active"
                              ? "Deactivate"
                              : "Activate"}
                          </Button>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {canAssignSchedules && employees.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-navy-900">
              Employee schedule assignments
            </CardTitle>
            <CardDescription>
              Assign a specific shift schedule or leave as location/default
              fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Assigned Schedule</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium text-navy-900">
                      {emp.employeeCode} — {emp.name}
                    </TableCell>
                    <TableCell>{emp.department}</TableCell>
                    <TableCell>{emp.location}</TableCell>
                    <TableCell className="min-w-56">
                      <NativeSelect
                        aria-label={`Schedule for ${emp.name}`}
                        value={emp.workScheduleId ?? ""}
                        disabled={isPending}
                        onChange={(e) =>
                          handleAssignSchedule(emp.id, e.target.value)
                        }
                      >
                        <option value="">Location / Default fallback</option>
                        {activeSchedules.map((sch) => (
                          <option key={sch.id} value={sch.id}>
                            {sch.name} ({sch.startTime}–{sch.endTime})
                          </option>
                        ))}
                      </NativeSelect>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
