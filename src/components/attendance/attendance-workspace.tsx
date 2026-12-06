"use client"

import { useMemo, useState } from "react"
import { CalendarCheck, Camera, History, ListChecks } from "lucide-react"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Status } from "@/components/ui/status"
import { AttendanceTable } from "@/components/attendance/attendance-table"
import { CheckInPanel } from "@/components/attendance/check-in-panel"
import {
  attendanceEmployees,
  type AttendanceStatus,
  type DailyAttendanceEntry,
  initialAttendanceRecords,
  TODAY_DATE,
} from "@/lib/mock-attendance"
import { cn } from "cn"

type AttendanceTab = "daily" | "check-in" | "history"

function filterRecords(
  records: DailyAttendanceEntry[],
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

function AttendanceWorkspace() {
  const [records, setRecords] = useState<DailyAttendanceEntry[]>(
    initialAttendanceRecords
  )
  const [activeTab, setActiveTab] = useState<AttendanceTab>("daily")

  // Daily attendance filters
  const [dailyDate, setDailyDate] = useState<string>(TODAY_DATE)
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
    () => records.filter((row) => row.date === dailyDate),
    [records, dailyDate]
  )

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
      filterRecords(records, {
        dateFilter: dailyDate,
        employeeFilter: dailyEmployee,
        searchQuery: dailySearch,
        statusFilter: dailyStatus,
      }),
    [records, dailyDate, dailyEmployee, dailySearch, dailyStatus]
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

  function handleRecordAttendance({
    employeeCode,
    action,
    method,
    timestamp,
  }: {
    employeeCode: string
    action: "check-in" | "check-out"
    method: "Face" | "PIN"
    timestamp: string
  }): { ok: true } | { ok: false; error: string } {
    const employee = attendanceEmployees.find(
      (e) => e.employeeCode === employeeCode
    )
    if (!employee) {
      return { ok: false, error: "Employee not found." }
    }

    const existing = records.find(
      (r) => r.date === TODAY_DATE && r.employeeCode === employeeCode
    )

    if (action === "check-in") {
      if (existing && existing.checkIn !== "—") {
        return {
          ok: false,
          error: `${employee.name} is already checked in today at ${existing.checkIn}.`,
        }
      }

      const nowHour = new Date().getHours()
      const nextStatus: AttendanceStatus = nowHour >= 9 ? "Late" : "Present"

      if (existing) {
        setRecords((prev) =>
          prev.map((row) =>
            row.id === existing.id
              ? {
                  ...row,
                  checkIn: timestamp,
                  checkOut: "—",
                  workHours: "In progress",
                  method,
                  status: nextStatus,
                }
              : row
          )
        )
      } else {
        const newEntry: DailyAttendanceEntry = {
          id: `att-${TODAY_DATE}-${Date.now()}`,
          date: TODAY_DATE,
          employeeCode: employee.employeeCode,
          name: employee.name,
          role: employee.role,
          department: employee.department,
          checkIn: timestamp,
          checkOut: "—",
          workHours: "In progress",
          method,
          status: nextStatus,
          location: employee.location,
        }
        setRecords((prev) => [newEntry, ...prev])
      }
      return { ok: true }
    }

    // Check-out
    if (!existing || existing.checkIn === "—") {
      return {
        ok: false,
        error: `${employee.name} has not checked in today yet.`,
      }
    }
    if (existing.checkOut !== "—") {
      return {
        ok: false,
        error: `${employee.name} already checked out today at ${existing.checkOut}.`,
      }
    }

    setRecords((prev) =>
      prev.map((row) =>
        row.id === existing.id
          ? {
              ...row,
              checkOut: timestamp,
              workHours: "8h 15m",
            }
          : row
      )
    )
    return { ok: true }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Attendance"
        description="Daily check-in logs, consent-first webcam & PIN verification, and attendance history."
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
      </div>

      {activeTab === "check-in" ? (
        <CheckInPanel
          records={records}
          onRecordAttendance={handleRecordAttendance}
          onViewDailyLog={() => {
            setDailyDate(TODAY_DATE)
            setActiveTab("daily")
          }}
        />
      ) : null}

      {activeTab === "daily" ? (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="daily-summary-label" className="flex flex-col gap-3">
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
                  <p className="text-xs text-muted-foreground">On-time arrivals</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="neutral">Late</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.late}
                  </p>
                  <p className="text-xs text-muted-foreground">After 09:00 AM</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="neutral">On Leave</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.onLeave}
                  </p>
                  <p className="text-xs text-muted-foreground">Approved leave</p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="flex flex-col gap-1 pt-4">
                  <Status tone="danger">Absent</Status>
                  <p className="text-2xl font-semibold text-navy-900">
                    {dailyCounts.absent}
                  </p>
                  <p className="text-xs text-muted-foreground">No check-in logged</p>
                </CardContent>
              </Card>
            </div>
          </section>

          <AttendanceTable
            title="Daily attendance table"
            description="Filter by date, employee, or status to review check-ins and check-outs."
            records={filteredDaily}
            showDateColumn={false}
            dateFilter={dailyDate}
            onDateFilterChange={(val) => setDailyDate(val || TODAY_DATE)}
            allowAllDates={false}
            employeeFilter={dailyEmployee}
            onEmployeeFilterChange={setDailyEmployee}
            searchQuery={dailySearch}
            onSearchQueryChange={setDailySearch}
            statusFilter={dailyStatus}
            onStatusFilterChange={setDailyStatus}
            onResetFilters={() => {
              setDailyDate(TODAY_DATE)
              setDailyEmployee("All")
              setDailySearch("")
              setDailyStatus("All")
            }}
          />
        </div>
      ) : null}

      {activeTab === "history" ? (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="history-summary-label" className="flex flex-col gap-3">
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
    </div>
  )
}

export { AttendanceWorkspace }
