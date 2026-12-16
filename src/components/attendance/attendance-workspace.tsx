"use client"

import { useMemo, useState } from "react"
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CalendarHeart,
  Camera,
  History,
  ListChecks,
} from "lucide-react"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Status } from "@/components/ui/status"
import { AttendanceTable } from "@/components/attendance/attendance-table"
import { CheckInPanel } from "@/components/attendance/check-in-panel"
import { WorkSchedulesPanel } from "@/components/attendance/work-schedules-panel"
import {
  buildDailyAttendanceEntries,
  findApplicableHoliday,
} from "@/lib/attendance/evaluation"
import type { AttendanceWorkspaceData } from "@/lib/attendance/queries"
import type {
  AttendanceEmployee,
  AttendanceRecordItem,
  WorkSchedule,
} from "@/lib/attendance/types"
import type { AttendanceStatus } from "@/lib/mock-attendance"
import { cn } from "cn"

type AttendanceTab = "daily" | "check-in" | "history" | "schedules"

function filterRecords(
  records: AttendanceRecordItem[],
  {
    dateFilter,
    employeeFilter,
    searchQuery,
    statusFilter,
  }: {
    dateFilter: string
    employeeFilter: string
    searchQuery: string
    statusFilter: "All" | AttendanceStatus
  }
) {
  const normalized = searchQuery.trim().toLowerCase()
  return records.filter((row) => {
    const matchesDate = dateFilter === "" || row.date === dateFilter
    const matchesEmployee =
      employeeFilter === "All" || row.employeeCode === employeeFilter
    const matchesStatus =
      statusFilter === "All" || row.status === statusFilter
    const matchesQuery =
      normalized.length === 0 ||
      row.name.toLowerCase().includes(normalized) ||
      row.employeeCode.toLowerCase().includes(normalized) ||
      row.department.toLowerCase().includes(normalized)
    return matchesDate && matchesEmployee && matchesStatus && matchesQuery
  })
}

function AttendanceWorkspace({
  initialData,
  canManageSchedules,
  canAssignSchedules,
}: {
  initialData: AttendanceWorkspaceData
  canManageSchedules: boolean
  canAssignSchedules: boolean
}) {
  const [employees, setEmployees] = useState<AttendanceEmployee[]>(
    initialData.employees
  )
  const [records, setRecords] = useState<AttendanceRecordItem[]>(
    initialData.records
  )
  const [workSchedules, setWorkSchedules] = useState<WorkSchedule[]>(
    initialData.workSchedules
  )
  const [activeTab, setActiveTab] = useState<AttendanceTab>("daily")

  const todayIso = initialData.todayIso

  // Daily attendance filters
  const [dailyDate, setDailyDate] = useState<string>(todayIso)
  const [dailyEmployee, setDailyEmployee] = useState<string>("All")
  const [dailySearch, setDailySearch] = useState<string>("")
  const [dailyStatus, setDailyStatus] = useState<"All" | AttendanceStatus>(
    "All"
  )

  // History filters
  const [historyDate, setHistoryDate] = useState<string>("")
  const [historyEmployee, setHistoryEmployee] = useState<string>("All")
  const [historySearch, setHistorySearch] = useState<string>("")
  const [historyStatus, setHistoryStatus] = useState<"All" | AttendanceStatus>(
    "All"
  )

  const dailyRecordsForDate = useMemo(
    () =>
      buildDailyAttendanceEntries({
        dateIso: dailyDate,
        todayIso,
        employees,
        recordedEntries: records,
        schedules: workSchedules,
        holidays: initialData.holidays,
        approvedLeaves: initialData.approvedLeaves,
      }),
    [
      dailyDate,
      todayIso,
      employees,
      records,
      workSchedules,
      initialData.holidays,
      initialData.approvedLeaves,
    ]
  )

  const activeHolidayOnDailyDate = useMemo(() => {
    const locations = new Set(employees.map((e) => e.location))
    locations.add("All Staff")
    for (const loc of locations) {
      const hol = findApplicableHoliday(dailyDate, loc, initialData.holidays)
      if (hol) return hol
    }
    return null
  }, [dailyDate, employees, initialData.holidays])

  const dailyCounts = useMemo(() => {
    const counts = {
      present: 0,
      late: 0,
      onLeave: 0,
      absent: 0,
    }
    for (const row of dailyRecordsForDate) {
      if (row.status === "Present") counts.present += 1
      else if (row.status === "Late") counts.late += 1
      else if (row.status === "On Leave") counts.onLeave += 1
      else if (row.status === "Absent") counts.absent += 1
    }
    return counts
  }, [dailyRecordsForDate])

  const filteredDaily = useMemo(
    () =>
      filterRecords(dailyRecordsForDate, {
        dateFilter: dailyDate,
        employeeFilter: dailyEmployee,
        searchQuery: dailySearch,
        statusFilter: dailyStatus,
      }),
    [dailyRecordsForDate, dailyDate, dailyEmployee, dailySearch, dailyStatus]
  )

  const filteredHistory = useMemo(
    () =>
      filterRecords(records, {
        dateFilter: historyDate,
        employeeFilter: historyEmployee,
        searchQuery: historySearch,
        statusFilter: historyStatus,
      }),
    [records, historyDate, historyEmployee, historySearch, historyStatus]
  )

  const historySummary = useMemo(() => {
    const total = filteredHistory.length
    const present = filteredHistory.filter((r) => r.status === "Present").length
    const late = filteredHistory.filter((r) => r.status === "Late").length
    const completed = filteredHistory.filter((r) => r.checkOut !== "—").length
    return { total, present, late, completed }
  }, [filteredHistory])

  function handleRecordSuccess(saved: AttendanceRecordItem) {
    setRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === saved.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = saved
        return next
      }
      return [saved, ...prev]
    })
  }

  function handlePinConfigured(employeeId: string) {
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === employeeId ? { ...e, pinConfigured: true } : e
      )
    )
  }

  function handleConsentSaved(employeeId: string, granted: boolean) {
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === employeeId
          ? {
              ...e,
              faceConsentGiven: granted,
              faceEnrolled: granted ? e.faceEnrolled : false,
            }
          : e
      )
    )
  }

  function handleFaceEnrolled(employeeId: string) {
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === employeeId
          ? { ...e, faceConsentGiven: true, faceEnrolled: true }
          : e
      )
    )
  }

  function handleEmployeeScheduleAssigned(
    employeeId: string,
    workScheduleId: string | null
  ) {
    setEmployees((prev) =>
      prev.map((e) => (e.id === employeeId ? { ...e, workScheduleId } : e))
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Attendance"
        description="Daily check-in logs, consent-first webcam & PIN verification, work schedules, and attendance history."
        action={
          activeTab === "check-in" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab("daily")}
            >
              <ListChecks className="size-4" />
              View Daily Log
            </Button>
          ) : (
            <Button type="button" onClick={() => setActiveTab("check-in")}>
              <Camera className="size-4" />
              Check-in / Check-out
            </Button>
          )
        }
      />

      {initialData.error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{initialData.error}</span>
        </div>
      ) : null}

      {/* View Switcher */}
      <div
        role="tablist"
        aria-label="Attendance views"
        className="flex flex-wrap items-center gap-2 border-b border-line pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "daily"}
          onClick={() => setActiveTab("daily")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            activeTab === "daily"
              ? "bg-navy-900 text-white"
              : "bg-surface text-muted-foreground hover:bg-muted hover:text-navy-900"
          )}
        >
          <CalendarCheck className="size-4" />
          Daily Attendance
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "check-in"}
          onClick={() => setActiveTab("check-in")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            activeTab === "check-in"
              ? "bg-navy-900 text-white"
              : "bg-surface text-muted-foreground hover:bg-muted hover:text-navy-900"
          )}
        >
          <Camera className="size-4" />
          Check-in / Check-out
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            activeTab === "history"
              ? "bg-navy-900 text-white"
              : "bg-surface text-muted-foreground hover:bg-muted hover:text-navy-900"
          )}
        >
          <History className="size-4" />
          Attendance History
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "schedules"}
          onClick={() => setActiveTab("schedules")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
            activeTab === "schedules"
              ? "bg-navy-900 text-white"
              : "bg-surface text-muted-foreground hover:bg-muted hover:text-navy-900"
          )}
        >
          <CalendarClock className="size-4" />
          Work Schedules
        </button>
      </div>

      {activeTab === "check-in" ? (
        <CheckInPanel
          employees={employees}
          records={records}
          todayIso={todayIso}
          currentEmployeeId={initialData.currentEmployeeId}
          onRecordSuccess={handleRecordSuccess}
          onPinConfigured={handlePinConfigured}
          onConsentSaved={handleConsentSaved}
          onFaceEnrolled={handleFaceEnrolled}
          onViewDailyLog={() => {
            setDailyDate(todayIso)
            setActiveTab("daily")
          }}
        />
      ) : null}

      {activeTab === "daily" ? (
        <div className="flex flex-col gap-6">
          {activeHolidayOnDailyDate ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm text-navy-900">
              <CalendarHeart className="size-4 shrink-0 text-emerald" />
              <span>
                <span className="font-medium">
                  {activeHolidayOnDailyDate.name}
                </span>{" "}
                ({activeHolidayOnDailyDate.category} ·{" "}
                {activeHolidayOnDailyDate.scope}) — excluded from employee
                absence calculations.
              </span>
            </div>
          ) : null}

          <section
            aria-labelledby="daily-summary-label"
            className="flex flex-col gap-3"
          >
            <SectionLabel id="daily-summary-label">
              Daily summary ({dailyDate})
            </SectionLabel>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="positive">Present</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.present}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    On-time arrivals
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="neutral">Late</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.late}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    After schedule grace period
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="neutral">On Leave</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.onLeave}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Approved leave (not absent)
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="danger">Absent</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.absent}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Unexcused working-day absence
                  </p>
                </CardContent>
              </Card>
            </div>
          </section>

          <AttendanceTable
            title="Daily attendance table"
            description="Filter by date, employee, or status to review check-ins and check-outs."
            employees={employees}
            records={filteredDaily}
            showDateColumn={false}
            dateFilter={dailyDate}
            onDateFilterChange={(val) => setDailyDate(val || todayIso)}
            allowAllDates={false}
            employeeFilter={dailyEmployee}
            onEmployeeFilterChange={setDailyEmployee}
            searchQuery={dailySearch}
            onSearchQueryChange={setDailySearch}
            statusFilter={dailyStatus}
            onStatusFilterChange={setDailyStatus}
            onResetFilters={() => {
              setDailyDate(todayIso)
              setDailyEmployee("All")
              setDailySearch("")
              setDailyStatus("All")
            }}
          />
        </div>
      ) : null}

      {activeTab === "history" ? (
        <div className="flex flex-col gap-6">
          <section
            aria-labelledby="history-summary-label"
            className="flex flex-col gap-3"
          >
            <SectionLabel id="history-summary-label">
              History overview
            </SectionLabel>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <span className="text-xs font-medium text-muted-foreground">
                    Total Records
                  </span>
                  <p className="text-2xl font-semibold text-navy-900">
                    {historySummary.total}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Matching current filters
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="positive">Present</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {historySummary.present}
                  </p>
                  <p className="text-xs text-muted-foreground">On-time shifts</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="neutral">Late</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {historySummary.late}
                  </p>
                  <p className="text-xs text-muted-foreground">Late check-ins</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <span className="text-xs font-medium text-muted-foreground">
                    Completed Shifts
                  </span>
                  <p className="text-2xl font-semibold text-navy-900">
                    {historySummary.completed}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    With check-out recorded
                  </p>
                </CardContent>
              </Card>
            </div>
          </section>

          <AttendanceTable
            title="Attendance history"
            description="Multi-day attendance log across all employees and verification methods."
            employees={employees}
            records={filteredHistory}
            showDateColumn={true}
            dateFilter={historyDate}
            onDateFilterChange={setHistoryDate}
            allowAllDates={true}
            employeeFilter={historyEmployee}
            onEmployeeFilterChange={setHistoryEmployee}
            searchQuery={historySearch}
            onSearchQueryChange={setHistorySearch}
            statusFilter={historyStatus}
            onStatusFilterChange={setHistoryStatus}
            onResetFilters={() => {
              setHistoryDate("")
              setHistoryEmployee("All")
              setHistorySearch("")
              setHistoryStatus("All")
            }}
          />
        </div>
      ) : null}

      {activeTab === "schedules" ? (
        <WorkSchedulesPanel
          schedules={workSchedules}
          employees={employees}
          canManageSchedules={canManageSchedules}
          canAssignSchedules={canAssignSchedules}
          onSchedulesChange={setWorkSchedules}
          onEmployeeScheduleAssigned={handleEmployeeScheduleAssigned}
        />
      ) : null}
    </div>
  )
}

export { AttendanceWorkspace }
