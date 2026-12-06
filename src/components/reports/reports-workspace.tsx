"use client"

import { useMemo, useState } from "react"
import {
  Banknote,
  CalendarCheck,
  CalendarOff,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Search,
  Users,
} from "lucide-react"
import { cn } from "cn"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { ReportCategoryChart } from "@/components/reports/report-charts"
import { ExportReportDialog } from "@/components/reports/export-report-dialog"
import { departments, type Department } from "@/lib/mock-employees"
import { formatLkr, formatLkrCompact } from "@/lib/mock-payroll"
import {
  attendanceReportRows,
  buildReportCsv,
  employeeReportRows,
  initialExportHistory,
  leaveReportRows,
  monthlyStatistics,
  payrollReportRows,
  type DatePreset,
  type ExportFormat,
  type ExportHistoryItem,
  type ReportCategory,
} from "@/lib/mock-reports"

type ActiveTab = ReportCategory | "exports"

const datePresets: { id: Exclude<DatePreset, "custom">; label: string; from: string; to: string }[] = [
  { id: "6m", label: "Last 6 Months", from: "2026-07", to: "2026-12" },
  { id: "q4", label: "Q4 2026", from: "2026-10", to: "2026-12" },
  { id: "2026-12", label: "Dec 2026", from: "2026-12", to: "2026-12" },
  { id: "2026-11", label: "Nov 2026", from: "2026-11", to: "2026-11" },
  { id: "2026-10", label: "Oct 2026", from: "2026-10", to: "2026-10" },
]

const categoryTabs: {
  id: ActiveTab
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "employees", label: "Employees", icon: Users },
  { id: "leave", label: "Leave", icon: CalendarOff },
  { id: "payroll", label: "Payroll", icon: Banknote },
  { id: "exports", label: "Export History", icon: History },
]

function triggerCsvDownload(fileName: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.setAttribute("download", fileName)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function ReportsWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("attendance")
  const [datePreset, setDatePreset] = useState<DatePreset>("6m")
  const [fromMonth, setFromMonth] = useState("2026-07")
  const [toMonth, setToMonth] = useState("2026-12")
  const [departmentFilter, setDepartmentFilter] = useState<Department | "All">("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [exportHistory, setExportHistory] =
    useState<ExportHistoryItem[]>(initialExportHistory)
  const [exportNotice, setExportNotice] = useState<string | null>(null)

  const handlePresetSelect = (preset: (typeof datePresets)[number]) => {
    setDatePreset(preset.id)
    setFromMonth(preset.from)
    setToMonth(preset.to)
  }

  const handleCustomMonthChange = (bound: "from" | "to", value: string) => {
    setDatePreset("custom")
    if (bound === "from") {
      setFromMonth(value)
      if (value > toMonth) setToMonth(value)
    } else {
      setToMonth(value)
      if (value < fromMonth) setFromMonth(value)
    }
  }

  const filteredMonthly = useMemo(() => {
    return monthlyStatistics.filter(
      (m) => m.monthKey >= fromMonth && m.monthKey <= toMonth
    )
  }, [fromMonth, toMonth])

  const filteredAttendance = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return attendanceReportRows.filter((row) => {
      if (row.monthKey < fromMonth || row.monthKey > toMonth) return false
      if (departmentFilter !== "All" && row.department !== departmentFilter) {
        return false
      }
      if (!q) return true
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q)
      )
    })
  }, [fromMonth, toMonth, departmentFilter, searchQuery])

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return employeeReportRows.filter((row) => {
      if (departmentFilter !== "All" && row.department !== departmentFilter) {
        return false
      }
      if (!q) return true
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.jobTitle.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q)
      )
    })
  }, [departmentFilter, searchQuery])

  const filteredLeave = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return leaveReportRows.filter((row) => {
      if (row.monthKey < fromMonth || row.monthKey > toMonth) return false
      if (departmentFilter !== "All" && row.department !== departmentFilter) {
        return false
      }
      if (!q) return true
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q)
      )
    })
  }, [fromMonth, toMonth, departmentFilter, searchQuery])

  const filteredPayroll = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return payrollReportRows.filter((row) => {
      if (row.monthKey < fromMonth || row.monthKey > toMonth) return false
      if (departmentFilter !== "All" && row.department !== departmentFilter) {
        return false
      }
      if (!q) return true
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q)
      )
    })
  }, [fromMonth, toMonth, departmentFilter, searchQuery])

  const summaryKpis = useMemo(() => {
    const source =
      filteredMonthly.length > 0 ? filteredMonthly : monthlyStatistics
    const avgAttendance = (
      source.reduce((acc, m) => acc + m.attendanceRate, 0) / source.length
    ).toFixed(1)
    const latest = source[source.length - 1]
    const totalHolidays = source.reduce(
      (acc, m) => acc + m.holidayDaysExcluded,
      0
    )
    const totalLeave = source.reduce((acc, m) => acc + m.leaveDaysTaken, 0)
    const totalApprovedLeave = source.reduce(
      (acc, m) => acc + m.approvedRequests,
      0
    )
    const totalNet = source.reduce((acc, m) => acc + m.totalNetPayroll, 0)
    const totalGross = source.reduce((acc, m) => acc + m.totalGrossPayroll, 0)

    return [
      {
        id: "attendance",
        label: "Avg Attendance Rate",
        value: `${avgAttendance}%`,
        detail: `${totalHolidays} Sri Lankan holidays excluded`,
        tone: "positive" as const,
        icon: CalendarCheck,
      },
      {
        id: "employees",
        label: "Active Workforce",
        value: `${latest.activeHeadcount}`,
        detail: `${latest.inactiveHeadcount} deactivated · ${latest.retentionRate}% retention`,
        tone: "neutral" as const,
        icon: Users,
      },
      {
        id: "leave",
        label: "Leave Days Taken",
        value: `${totalLeave}`,
        detail: `${totalApprovedLeave} approved requests in period`,
        tone: "neutral" as const,
        icon: CalendarOff,
      },
      {
        id: "payroll",
        label: "Net Payroll Total",
        value: formatLkrCompact(totalNet),
        detail: `Gross ${formatLkrCompact(totalGross)}`,
        tone: "positive" as const,
        icon: Banknote,
      },
    ]
  }, [filteredMonthly])

  const handleExport = ({
    category,
    format,
    fromMonth: expFrom,
    toMonth: expTo,
    department,
  }: {
    category: ReportCategory | "all"
    format: ExportFormat
    fromMonth: string
    toMonth: string
    department: Department | "All"
    includeDeactivated: boolean
    includeHolidayNotes: boolean
  }) => {
    const scopedMonthly = monthlyStatistics.filter(
      (m) => m.monthKey >= expFrom && m.monthKey <= expTo
    )
    const filterDept = <T extends { department: Department }>(rows: T[]) =>
      department === "All"
        ? rows
        : rows.filter((r) => r.department === department)

    const { csv, rowCount } = buildReportCsv(category, {
      attendance: filterDept(
        attendanceReportRows.filter(
          (r) => r.monthKey >= expFrom && r.monthKey <= expTo
        )
      ),
      employees: filterDept(employeeReportRows),
      leave: filterDept(
        leaveReportRows.filter(
          (r) => r.monthKey >= expFrom && r.monthKey <= expTo
        )
      ),
      payroll: filterDept(
        payrollReportRows.filter(
          (r) => r.monthKey >= expFrom && r.monthKey <= expTo
        )
      ),
      monthly: scopedMonthly,
    })

    const ext = format.toLowerCase()
    const fileName = `pulsehr-${category}-report-${expFrom}-to-${expTo}.${ext}`

    if (format === "CSV") {
      triggerCsvDownload(fileName, csv)
    }

    const newItem: ExportHistoryItem = {
      id: `exp-${Date.now()}`,
      fileName,
      category,
      format,
      dateRangeLabel: expFrom === expTo ? expFrom : `${expFrom} to ${expTo}`,
      departmentScope:
        department === "All" ? "All Departments" : department,
      generatedAt: "2026-12-06 23:30",
      generatedBy: "Amaya Karunaratne",
      rowCount,
      status: "Completed",
    }

    setExportHistory((prev) => [newItem, ...prev])
    setExportNotice(
      format === "CSV"
        ? `Downloaded ${fileName} (${rowCount} rows).`
        : `Generated ${fileName} (${rowCount} rows) and added to Export History.`
    )
  }

  const handleQuickCsv = (category: ReportCategory) => {
    handleExport({
      category,
      format: "CSV",
      fromMonth,
      toMonth,
      department: departmentFilter,
      includeDeactivated: true,
      includeHolidayNotes: true,
    })
  }

  const activeReportCategory: ReportCategory =
    activeTab === "exports" ? "attendance" : activeTab

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Reports & Analytics"
        description="Attendance, employee, leave, and payroll reports with monthly statistics, Sri Lankan holiday exclusions, and exportable summaries."
        action={
          <Button type="button" onClick={() => setExportDialogOpen(true)}>
            <Download className="size-4" aria-hidden />
            Export Report
          </Button>
        }
      />

      {exportNotice ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm text-navy-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-emerald" aria-hidden />
            {exportNotice}
          </span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="text-xs font-medium text-muted-foreground hover:text-navy-900"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Date & scope filters */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {datePresets.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  size="xs"
                  variant={datePreset === preset.id ? "default" : "outline"}
                  onClick={() => handlePresetSelect(preset)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              Showing {filteredMonthly.length}{" "}
              {filteredMonthly.length === 1 ? "month" : "months"} ({fromMonth} to{" "}
              {toMonth})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee or code..."
                aria-label="Search report rows"
                className="pl-9"
              />
            </div>

            <NativeSelect
              value={departmentFilter}
              onChange={(e) =>
                setDepartmentFilter(e.target.value as Department | "All")
              }
              aria-label="Filter by department"
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </NativeSelect>

            <div className="flex items-center gap-2">
              <label
                htmlFor="report-from-month"
                className="shrink-0 text-xs font-medium text-muted-foreground"
              >
                From
              </label>
              <Input
                id="report-from-month"
                type="month"
                value={fromMonth}
                min="2026-07"
                max="2026-12"
                onChange={(e) =>
                  handleCustomMonthChange("from", e.target.value)
                }
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="report-to-month"
                className="shrink-0 text-xs font-medium text-muted-foreground"
              >
                To
              </label>
              <Input
                id="report-to-month"
                type="month"
                value={toMonth}
                min="2026-07"
                max="2026-12"
                onChange={(e) => handleCustomMonthChange("to", e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Monthly statistics KPI strip */}
      <section aria-labelledby="monthly-stats-heading" className="space-y-3">
        <SectionLabel id="monthly-stats-heading">
          Monthly statistics overview
        </SectionLabel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryKpis.map((kpi) => {
            const Icon = kpi.icon
            const isPositive = kpi.tone === "positive"
            return (
              <Card key={kpi.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                  <div className="min-w-0">
                    <CardDescription className="text-sm font-medium text-muted-foreground">
                      {kpi.label}
                    </CardDescription>
                    <CardTitle
                      className={cn(
                        "mt-1 text-2xl font-semibold tracking-tight",
                        isPositive ? "text-emerald" : "text-navy-900"
                      )}
                    >
                      {kpi.value}
                    </CardTitle>
                  </div>
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas",
                      isPositive ? "text-emerald" : "text-navy-900"
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">{kpi.detail}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Report category tabs */}
      <div
        role="tablist"
        aria-label="Report categories"
        className="flex flex-wrap items-center gap-2 border-b border-line pb-3"
      >
        {categoryTabs.map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald",
                selected
                  ? "bg-navy-900 text-white"
                  : "border border-line bg-surface text-navy-900 hover:bg-canvas"
              )}
            >
              <Icon className="size-4" aria-hidden />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Category chart + detailed report table */}
      {activeTab !== "exports" ? (
        <div className="space-y-6">
          <ReportCategoryChart
            category={activeReportCategory}
            monthlyData={
              filteredMonthly.length > 0 ? filteredMonthly : monthlyStatistics
            }
            selectedDepartment={departmentFilter}
          />

          {activeTab === "attendance" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-navy-900">
                  Attendance report details
                </CardTitle>
                <CardDescription>
                  Employee attendance breakdown with Sri Lankan statutory
                  holidays excluded from absence calculations.
                </CardDescription>
                <CardAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleQuickCsv("attendance")}
                  >
                    <FileSpreadsheet className="size-4" aria-hidden />
                    Export CSV
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Working</TableHead>
                        <TableHead className="text-right">Present</TableHead>
                        <TableHead className="text-right">Late</TableHead>
                        <TableHead className="text-right">Absent</TableHead>
                        <TableHead className="text-right">
                          Holidays Excl.
                        </TableHead>
                        <TableHead className="text-right">Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAttendance.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className="py-8 text-center text-sm text-muted-foreground"
                          >
                            No attendance records match the current filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredAttendance.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <div className="font-medium text-navy-900">
                                {row.fullName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {row.employeeCode} · {row.location}
                              </div>
                            </TableCell>
                            <TableCell>{row.department}</TableCell>
                            <TableCell>{row.monthKey}</TableCell>
                            <TableCell className="text-right">
                              {row.workingDays}
                            </TableCell>
                            <TableCell className="text-right font-medium text-navy-900">
                              {row.presentDays}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.lateDays}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.absentDays}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {row.holidaysExcluded}
                            </TableCell>
                            <TableCell className="text-right">
                              <Status
                                tone={
                                  row.attendanceRate >= 95
                                    ? "positive"
                                    : "neutral"
                                }
                              >
                                {row.attendanceRate.toFixed(1)}%
                              </Status>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "employees" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-navy-900">
                  Employee report details
                </CardTitle>
                <CardDescription>
                  Workforce directory including deactivated staff with retained
                  attendance, leave, and payroll history.
                </CardDescription>
                <CardAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleQuickCsv("employees")}
                  >
                    <FileSpreadsheet className="size-4" aria-hidden />
                    Export CSV
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Start Date</TableHead>
                        <TableHead className="text-right">
                          Attendance Days
                        </TableHead>
                        <TableHead className="text-right">Leave Days</TableHead>
                        <TableHead className="text-right">
                          Payroll Runs
                        </TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEmployees.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={8}
                            className="py-8 text-center text-sm text-muted-foreground"
                          >
                            No employee records match the current filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredEmployees.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <div className="font-medium text-navy-900">
                                {row.fullName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {row.employeeCode} · {row.jobTitle}
                              </div>
                            </TableCell>
                            <TableCell>{row.department}</TableCell>
                            <TableCell>{row.employmentType}</TableCell>
                            <TableCell>{row.startDate}</TableCell>
                            <TableCell className="text-right">
                              {row.attendanceDays}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.leaveTakenDays}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.payrollRuns}
                            </TableCell>
                            <TableCell>
                              <Status
                                tone={
                                  row.status === "Active"
                                    ? "positive"
                                    : "neutral"
                                }
                              >
                                {row.status}
                              </Status>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "leave" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-navy-900">
                  Leave report details
                </CardTitle>
                <CardDescription>
                  Leave utilization by category with Poya and statutory holidays
                  automatically excluded.
                </CardDescription>
                <CardAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleQuickCsv("leave")}
                  >
                    <FileSpreadsheet className="size-4" aria-hidden />
                    Export CSV
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Annual</TableHead>
                        <TableHead className="text-right">Casual</TableHead>
                        <TableHead className="text-right">Medical</TableHead>
                        <TableHead className="text-right">No-Pay</TableHead>
                        <TableHead className="text-right">
                          Holidays Excl.
                        </TableHead>
                        <TableHead className="text-right">Total Used</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLeave.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className="py-8 text-center text-sm text-muted-foreground"
                          >
                            No leave records match the current filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredLeave.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <div className="font-medium text-navy-900">
                                {row.fullName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {row.employeeCode}
                              </div>
                            </TableCell>
                            <TableCell>{row.department}</TableCell>
                            <TableCell>{row.monthKey}</TableCell>
                            <TableCell className="text-right">
                              {row.annualUsed}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.casualUsed}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.medicalUsed}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.noPayUsed}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {row.holidaysExcluded}
                            </TableCell>
                            <TableCell className="text-right font-medium text-navy-900">
                              {row.totalLeaveDays} days
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "payroll" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-navy-900">
                  Payroll report details
                </CardTitle>
                <CardDescription>
                  Salary disbursement breakdown including allowances,
                  attendance-based adjustments, and statutory deductions (LKR).
                </CardDescription>
                <CardAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleQuickCsv("payroll")}
                  >
                    <FileSpreadsheet className="size-4" aria-hidden />
                    Export CSV
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Basic</TableHead>
                        <TableHead className="text-right">Allowances</TableHead>
                        <TableHead className="text-right">
                          Attendance Adj.
                        </TableHead>
                        <TableHead className="text-right">Deductions</TableHead>
                        <TableHead className="text-right">Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPayroll.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className="py-8 text-center text-sm text-muted-foreground"
                          >
                            No payroll records match the current filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredPayroll.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <div className="font-medium text-navy-900">
                                {row.fullName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {row.employeeCode}
                              </div>
                            </TableCell>
                            <TableCell>{row.department}</TableCell>
                            <TableCell>{row.monthLabel}</TableCell>
                            <TableCell className="text-right">
                              {formatLkr(row.basicSalary)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatLkr(row.allowances)}
                            </TableCell>
                            <TableCell className="text-right">
                              {row.attendanceAdjustment === 0
                                ? "—"
                                : formatLkr(row.attendanceAdjustment)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatLkr(row.deductions)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-navy-900">
                              {formatLkr(row.netSalary)}
                            </TableCell>
                            <TableCell>
                              <Status
                                tone={
                                  row.runStatus === "Paid" ||
                                  row.runStatus === "Approved"
                                    ? "positive"
                                    : "neutral"
                                }
                              >
                                {row.runStatus}
                              </Status>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Monthly statistics table across all modules */}
          <Card>
            <CardHeader>
              <CardTitle className="text-navy-900">
                Monthly statistics log
              </CardTitle>
              <CardDescription>
                Month-by-month workforce, attendance, leave, and payroll totals
                for the selected date range.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Working Days</TableHead>
                      <TableHead className="text-right">
                        Holidays Excl.
                      </TableHead>
                      <TableHead className="text-right">
                        Attendance %
                      </TableHead>
                      <TableHead className="text-right">Active Staff</TableHead>
                      <TableHead className="text-right">Leave Days</TableHead>
                      <TableHead className="text-right">Net Payroll</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMonthly.map((m) => (
                      <TableRow key={m.monthKey}>
                        <TableCell className="font-medium text-navy-900">
                          {m.monthLabel}
                        </TableCell>
                        <TableCell className="text-right">
                          {m.workingDays}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {m.holidayDaysExcluded}
                        </TableCell>
                        <TableCell className="text-right">
                          <Status
                            tone={
                              m.attendanceRate >= 94.5 ? "positive" : "neutral"
                            }
                          >
                            {m.attendanceRate.toFixed(1)}%
                          </Status>
                        </TableCell>
                        <TableCell className="text-right">
                          {m.activeHeadcount}
                        </TableCell>
                        <TableCell className="text-right">
                          {m.leaveDaysTaken}
                        </TableCell>
                        <TableCell className="text-right font-medium text-navy-900">
                          {formatLkr(m.totalNetPayroll)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-navy-900">Export history</CardTitle>
            <CardDescription>
              Recently generated CSV, Excel, and PDF reports. Biometric face
              data is never exported.
            </CardDescription>
            <CardAction>
              <Button
                type="button"
                size="sm"
                onClick={() => setExportDialogOpen(true)}
              >
                <Download className="size-4" aria-hidden />
                New Export
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File Name</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Date Range</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead className="text-right">Rows</TableHead>
                    <TableHead>Generated</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exportHistory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-navy-900">
                        {item.fileName}
                      </TableCell>
                      <TableCell>{item.format}</TableCell>
                      <TableCell>{item.dateRangeLabel}</TableCell>
                      <TableCell>{item.departmentScope}</TableCell>
                      <TableCell className="text-right">
                        {item.rowCount}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-navy-900">
                          {item.generatedAt}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.generatedBy}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Status tone="positive">{item.status}</Status>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <ExportReportDialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        defaultCategory={activeReportCategory}
        defaultFromMonth={fromMonth}
        defaultToMonth={toMonth}
        defaultDepartment={departmentFilter}
        onExport={handleExport}
      />
    </div>
  )
}
