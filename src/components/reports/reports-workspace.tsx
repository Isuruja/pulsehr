"use client"

import { useMemo, useState, useTransition } from "react"
import {
  Banknote,
  CalendarCheck,
  CalendarOff,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Search,
  Users,
} from "lucide-react"
import { cn } from "cn"
import { loadReportsRangeAction } from "@/app/actions/report-management"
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
import { formatLkr, formatLkrCompact } from "@/lib/mock-payroll"
import { buildReportCsv, isValidMonthKey } from "@/lib/reports/aggregations"
import type {
  DatePreset,
  ExportFormat,
  ExportHistoryItem,
  MonthlyStatRecord,
  ReportCategory,
  ReportsDatePresetOption,
  ReportsWorkspaceData,
} from "@/lib/reports/types"

type ActiveTab = ReportCategory | "exports"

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

function formatColomboTimestamp(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now)
}

export function ReportsWorkspace({
  initialData,
}: {
  initialData: ReportsWorkspaceData
}) {
  const [data, setData] = useState<ReportsWorkspaceData>(initialData)
  const [activeTab, setActiveTab] = useState<ActiveTab>("attendance")
  const [datePreset, setDatePreset] = useState<DatePreset>("6m")
  const [fromMonth, setFromMonth] = useState(initialData.loadedFromMonth)
  const [toMonth, setToMonth] = useState(initialData.loadedToMonth)
  const [departmentFilter, setDepartmentFilter] = useState<string>("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [exportHistory, setExportHistory] = useState<ExportHistoryItem[]>(
    initialData.exportHistory
  )
  const [exportNotice, setExportNotice] = useState<string | null>(null)
  const [rangeError, setRangeError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const categoryTabs = useMemo(() => {
    const tabs: {
      id: ActiveTab
      label: string
      icon: React.ComponentType<{ className?: string }>
    }[] = [
      { id: "attendance", label: "Attendance", icon: CalendarCheck },
      { id: "employees", label: "Employees", icon: Users },
      { id: "leave", label: "Leave", icon: CalendarOff },
    ]
    if (data.capabilities.canViewPayroll) {
      tabs.push({ id: "payroll", label: "Payroll", icon: Banknote })
    }
    tabs.push({ id: "exports", label: "Export History", icon: History })
    return tabs
  }, [data.capabilities.canViewPayroll])

  const ensureRangeLoaded = (nextFrom: string, nextTo: string) => {
    if (!isValidMonthKey(nextFrom) || !isValidMonthKey(nextTo)) return
    if (
      nextFrom >= data.loadedFromMonth &&
      nextTo <= data.loadedToMonth
    ) {
      setRangeError(null)
      return
    }

    const fetchFrom =
      nextFrom < data.loadedFromMonth ? nextFrom : data.loadedFromMonth
    const fetchTo = nextTo > data.loadedToMonth ? nextTo : data.loadedToMonth

    startTransition(async () => {
      const result = await loadReportsRangeAction({
        fromMonth: fetchFrom,
        toMonth: fetchTo,
      })
      if (!result.ok) {
        setRangeError(result.error)
        return
      }
      setRangeError(null)
      setData(result.data)
    })
  }

  const handlePresetSelect = (preset: ReportsDatePresetOption) => {
    setDatePreset(preset.id)
    setFromMonth(preset.from)
    setToMonth(preset.to)
    ensureRangeLoaded(preset.from, preset.to)
  }

  const handleCustomMonthChange = (bound: "from" | "to", value: string) => {
    if (!isValidMonthKey(value)) return
    setDatePreset("custom")
    let nextFrom = fromMonth
    let nextTo = toMonth
    if (bound === "from") {
      nextFrom = value
      setFromMonth(value)
      if (value > toMonth) {
        nextTo = value
        setToMonth(value)
      }
    } else {
      nextTo = value
      setToMonth(value)
      if (value < fromMonth) {
        nextFrom = value
        setFromMonth(value)
      }
    }
    ensureRangeLoaded(nextFrom, nextTo)
  }

  const filteredAttendance = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.attendanceRows.filter((row) => {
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
  }, [data.attendanceRows, fromMonth, toMonth, departmentFilter, searchQuery])

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.employeeRows.filter((row) => {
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
  }, [data.employeeRows, departmentFilter, searchQuery])

  const filteredLeave = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.leaveRows.filter((row) => {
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
  }, [data.leaveRows, fromMonth, toMonth, departmentFilter, searchQuery])

  const filteredPayroll = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.payrollRows.filter((row) => {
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
  }, [data.payrollRows, fromMonth, toMonth, departmentFilter, searchQuery])

  const filteredMonthly: MonthlyStatRecord[] = useMemo(() => {
    const base = data.monthlyStatistics.filter(
      (m) => m.monthKey >= fromMonth && m.monthKey <= toMonth
    )
    if (departmentFilter === "All") {
      return base
    }

    const deptEmployees = data.employeeRows.filter(
      (e) => e.department === departmentFilter
    )
    const activeDeptCount = deptEmployees.filter(
      (e) => e.status === "Active"
    ).length
    const inactiveDeptCount = deptEmployees.length - activeDeptCount

    return base.map((m) => {
      const mAtt = data.attendanceRows.filter(
        (r) => r.monthKey === m.monthKey && r.department === departmentFilter
      )
      const present = mAtt.reduce((s, r) => s + r.presentDays, 0)
      const late = mAtt.reduce((s, r) => s + r.lateDays, 0)
      const absent = mAtt.reduce((s, r) => s + r.absentDays, 0)
      const working = mAtt.reduce((s, r) => s + r.workingDays, 0)
      const attRate =
        working > 0 ? Math.round((present / working) * 1000) / 10 : 0

      const mLeave = data.leaveRows.filter(
        (r) => r.monthKey === m.monthKey && r.department === departmentFilter
      )
      const leaveDays = mLeave.reduce((s, r) => s + r.totalLeaveDays, 0)
      const noPay = mLeave.reduce((s, r) => s + r.noPayUsed, 0)

      const mPay = data.payrollRows.filter(
        (r) => r.monthKey === m.monthKey && r.department === departmentFilter
      )
      const gross = mPay.reduce((s, r) => s + r.grossSalary, 0)
      const net = mPay.reduce((s, r) => s + r.netSalary, 0)
      const deductions = mPay.reduce((s, r) => s + r.deductions, 0)
      const allowances = mPay.reduce((s, r) => s + r.allowances, 0)

      return {
        ...m,
        attendanceRate: attRate,
        presentCount: present,
        lateCount: late,
        absentCount: absent,
        totalHeadcount: deptEmployees.length,
        activeHeadcount: activeDeptCount,
        inactiveHeadcount: inactiveDeptCount,
        retentionRate:
          deptEmployees.length > 0
            ? Math.round((activeDeptCount / deptEmployees.length) * 1000) / 10
            : 100,
        leaveDaysTaken: leaveDays,
        noPayDays: noPay,
        totalGrossPayroll: gross,
        totalNetPayroll: net,
        totalDeductions: deductions,
        totalAllowances: allowances,
      }
    })
  }, [
    data.monthlyStatistics,
    data.employeeRows,
    data.attendanceRows,
    data.leaveRows,
    data.payrollRows,
    fromMonth,
    toMonth,
    departmentFilter,
  ])

  const summaryKpis = useMemo(() => {
    const source = filteredMonthly
    const count = source.length
    const avgAttendance =
      count > 0
        ? (
            source.reduce((acc, m) => acc + m.attendanceRate, 0) / count
          ).toFixed(1)
        : "0.0"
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

    const items = [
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
        value: `${latest?.activeHeadcount ?? 0}`,
        detail: `${latest?.inactiveHeadcount ?? 0} deactivated · ${latest?.retentionRate ?? 100}% retention`,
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
    ]

    if (data.capabilities.canViewPayroll) {
      items.push({
        id: "payroll",
        label: "Net Payroll Total",
        value: formatLkrCompact(totalNet),
        detail: `Gross ${formatLkrCompact(totalGross)}`,
        tone: "positive" as const,
        icon: Banknote,
      })
    }

    return items
  }, [filteredMonthly, data.capabilities.canViewPayroll])

  const handleExport = ({
    category,
    format,
    fromMonth: expFrom,
    toMonth: expTo,
    department,
    includeDeactivated,
    includeHolidayNotes,
  }: {
    category: ReportCategory | "all"
    format: ExportFormat
    fromMonth: string
    toMonth: string
    department: string
    includeDeactivated: boolean
    includeHolidayNotes: boolean
  }) => {
    const safeCategory =
      !data.capabilities.canViewPayroll && category === "payroll"
        ? "attendance"
        : category

    const scopedMonthly = filteredMonthly.filter(
      (m) => m.monthKey >= expFrom && m.monthKey <= expTo
    )
    const filterDept = <T extends { department: string }>(rows: T[]) =>
      department === "All"
        ? rows
        : rows.filter((r) => r.department === department)

    const { csv, rowCount } = buildReportCsv(
      safeCategory,
      {
        attendance: filterDept(
          data.attendanceRows.filter(
            (r) => r.monthKey >= expFrom && r.monthKey <= expTo
          )
        ),
        employees: filterDept(data.employeeRows),
        leave: filterDept(
          data.leaveRows.filter(
            (r) => r.monthKey >= expFrom && r.monthKey <= expTo
          )
        ),
        payroll: data.capabilities.canViewPayroll
          ? filterDept(
              data.payrollRows.filter(
                (r) => r.monthKey >= expFrom && r.monthKey <= expTo
              )
            )
          : [],
        monthly: scopedMonthly,
      },
      { includeDeactivated, includeHolidayNotes }
    )

    const ext = format.toLowerCase()
    const fileName = `pulsehr-${safeCategory}-report-${expFrom}-to-${expTo}.${ext}`

    if (format === "CSV") {
      triggerCsvDownload(fileName, csv)
    }

    const newItem: ExportHistoryItem = {
      id: `exp-${Date.now()}`,
      fileName,
      category: safeCategory,
      format,
      dateRangeLabel: expFrom === expTo ? expFrom : `${expFrom} to ${expTo}`,
      departmentScope:
        department === "All" ? "All Departments" : department,
      generatedAt: formatColomboTimestamp(),
      generatedBy: data.actorName,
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
    activeTab === "exports"
      ? "attendance"
      : activeTab === "payroll" && !data.capabilities.canViewPayroll
        ? "attendance"
        : activeTab

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Reports & Analytics"
        description={`Attendance, employee, leave, and payroll reports with Sri Lankan holiday exclusions · ${data.scopeLabel}`}
        action={
          <Button type="button" onClick={() => setExportDialogOpen(true)}>
            <Download className="size-4" aria-hidden />
            Export Report
          </Button>
        }
      />

      {data.error || rangeError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {data.error ?? rangeError}
        </div>
      ) : null}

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
              {data.datePresets.map((preset) => (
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
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin text-emerald" aria-hidden />
              ) : null}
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
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="All">All Departments</option>
              {data.departments.map((dept) => (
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
                max={data.currentMonthKey}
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
                max={data.currentMonthKey}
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
            monthlyData={filteredMonthly}
            departmentHeadcount={data.departmentHeadcount}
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
                  {exportHistory.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-8 text-center text-sm text-muted-foreground"
                      >
                        No exports generated in this session yet. Click New Export to download a report.
                      </TableCell>
                    </TableRow>
                  ) : (
                    exportHistory.map((item) => (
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
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {exportDialogOpen ? (
        <ExportReportDialog
          open={exportDialogOpen}
          onClose={() => setExportDialogOpen(false)}
          defaultCategory={activeReportCategory}
          defaultFromMonth={fromMonth}
          defaultToMonth={toMonth}
          defaultDepartment={departmentFilter}
          departments={data.departments}
          canViewPayroll={data.capabilities.canViewPayroll}
          maxMonth={data.currentMonthKey}
          onExport={handleExport}
        />
      ) : null}
    </div>
  )
}
