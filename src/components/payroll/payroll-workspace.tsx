"use client"

import { useMemo, useState } from "react"
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  History,
  Search,
  ShieldCheck,
} from "lucide-react"
import { cn } from "cn"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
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
import { PayrollOverview } from "@/components/payroll/payroll-overview"
import { PayslipPreviewDialog } from "@/components/payroll/payslip-preview-dialog"
import {
  departments,
  employeeRoles,
  type Department,
  type EmployeeRole,
} from "@/lib/mock-employees"
import {
  formatLkr,
  initialEmployeePayrollRecords,
  initialPayrollRuns,
  payrollRolePersonas,
  type EmployeePayrollRecord,
  type PayrollRunStatus,
  type PayslipStatus,
} from "@/lib/mock-payroll"

type WorkspaceTab = "overview" | "history"

function payslipStatusTone(status: PayslipStatus) {
  if (status === "Issued") return "positive"
  return "neutral"
}

function runStatusTone(status: PayrollRunStatus) {
  if (status === "Paid" || status === "Approved") return "positive"
  return "neutral"
}

export function PayrollWorkspace() {
  const [activeRole, setActiveRole] = useState<EmployeeRole>("HR Manager")
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview")
  const [selectedRunId, setSelectedRunId] = useState<string>(
    initialPayrollRuns[0].id
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [departmentFilter, setDepartmentFilter] = useState<Department | "All">(
    "All"
  )
  const [statusFilter, setStatusFilter] = useState<PayslipStatus | "All">(
    "All"
  )
  const [previewRecord, setPreviewRecord] =
    useState<EmployeePayrollRecord | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)

  const canManagePayroll =
    activeRole === "Admin" || activeRole === "HR Manager"
  const currentPersona = payrollRolePersonas[activeRole]

  const activeRun = useMemo(
    () =>
      initialPayrollRuns.find((run) => run.id === selectedRunId) ??
      initialPayrollRuns[0],
    [selectedRunId]
  )

  const runRecords = useMemo(() => {
    const recordsForRun = initialEmployeePayrollRecords.filter(
      (rec) => rec.runId === activeRun.id
    )
    if (!canManagePayroll) {
      return recordsForRun.filter(
        (rec) => rec.employeeId === currentPersona.employeeId
      )
    }
    return recordsForRun
  }, [activeRun.id, canManagePayroll, currentPersona.employeeId])

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return runRecords.filter((rec) => {
      if (departmentFilter !== "All" && rec.department !== departmentFilter) {
        return false
      }
      if (statusFilter !== "All" && rec.payslipStatus !== statusFilter) {
        return false
      }
      if (!query) return true
      return (
        rec.fullName.toLowerCase().includes(query) ||
        rec.employeeCode.toLowerCase().includes(query) ||
        rec.jobTitle.toLowerCase().includes(query)
      )
    })
  }, [runRecords, departmentFilter, statusFilter, searchQuery])

  const ownLatestRecord = useMemo(
    () =>
      initialEmployeePayrollRecords.find(
        (rec) =>
          rec.runId === activeRun.id &&
          rec.employeeId === currentPersona.employeeId
      ) ??
      initialEmployeePayrollRecords.find(
        (rec) => rec.employeeId === currentPersona.employeeId
      ) ??
      null,
    [activeRun.id, currentPersona.employeeId]
  )

  const previewRun = useMemo(() => {
    if (!previewRecord) return activeRun
    return (
      initialPayrollRuns.find((run) => run.id === previewRecord.runId) ??
      activeRun
    )
  }, [previewRecord, activeRun])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll"
        description={
          canManagePayroll
            ? "Monthly payroll overview, salary breakdowns, attendance-based adjustments, payslip previews, and run history."
            : "View your monthly salary breakdown, attendance adjustments, and payslip history."
        }
        action={
          canManagePayroll ? (
            <Button
              type="button"
              onClick={() =>
                setExportNotice(
                  `Prepared mock payroll summary for ${activeRun.monthLabel} (${activeRun.headcount} records).`
                )
              }
            >
              <Download className="size-4" aria-hidden />
              Export Payroll Summary
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!ownLatestRecord}
              onClick={() => {
                if (ownLatestRecord) setPreviewRecord(ownLatestRecord)
              }}
            >
              <FileText className="size-4" aria-hidden />
              Preview Latest Payslip
            </Button>
          )
        }
      />

      {exportNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald/30 bg-accent/60 px-4 py-2.5 text-sm text-navy-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald" aria-hidden />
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

      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "overview"
                  ? "bg-surface text-navy-900 shadow-xs"
                  : "text-muted-foreground hover:text-navy-900"
              )}
            >
              <FileText className="size-3.5" aria-hidden />
              {canManagePayroll ? "Monthly Overview & Salaries" : "My Salary"}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "history"
                  ? "bg-surface text-navy-900 shadow-xs"
                  : "text-muted-foreground hover:text-navy-900"
              )}
            >
              <History className="size-3.5" aria-hidden />
              Payroll History
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="payroll-month-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Period
            </label>
            <NativeSelect
              id="payroll-month-select"
              value={selectedRunId}
              onChange={(e) => {
                setSelectedRunId(e.target.value)
                setExportNotice(null)
              }}
              className="h-8 w-44 text-xs"
            >
              {initialPayrollRuns.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.monthLabel} ({run.status})
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald" aria-hidden />
            Preview role:
          </span>
          <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
            {employeeRoles.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  activeRole === role
                    ? "bg-navy-900 text-white"
                    : "text-muted-foreground hover:text-navy-900"
                )}
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === "overview" ? (
        <div className="space-y-6">
          {canManagePayroll ? (
            <PayrollOverview
              activeRun={activeRun}
              runs={initialPayrollRuns}
            />
          ) : ownLatestRecord ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card>
                <CardHeader>
                  <CardDescription>Net Salary ({activeRun.shortMonth})</CardDescription>
                  <CardTitle className="text-2xl font-semibold text-emerald">
                    {formatLkr(ownLatestRecord.netSalary)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-muted-foreground">
                  Pay date: {activeRun.payDate} · {ownLatestRecord.bankName}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Basic Salary</CardDescription>
                  <CardTitle className="text-2xl font-semibold text-navy-900">
                    {formatLkr(ownLatestRecord.basicSalary)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-muted-foreground">
                  Gross: {formatLkr(ownLatestRecord.grossSalary)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Allowances &amp; Attendance</CardDescription>
                  <CardTitle className="text-2xl font-semibold text-navy-900">
                    {formatLkr(ownLatestRecord.allowancesTotal)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-muted-foreground">
                  Attendance adj.:{" "}
                  {formatLkr(
                    ownLatestRecord.attendanceAdjustment.adjustmentAmount
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Deductions</CardDescription>
                  <CardTitle className="text-2xl font-semibold text-navy-900">
                    {formatLkr(ownLatestRecord.deductionsTotal)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-muted-foreground">
                  {ownLatestRecord.deductions.map((d) => d.label).join(", ")}
                </CardContent>
              </Card>
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <SectionLabel>
                    {canManagePayroll
                      ? `Employee salary table · ${activeRun.monthLabel}`
                      : `My salary record · ${activeRun.monthLabel}`}
                  </SectionLabel>
                  <CardDescription className="mt-1">
                    Mock salary figures with itemized allowances, deductions,
                    and attendance-based adjustments.
                  </CardDescription>
                </div>
                {canManagePayroll ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-52">
                      <Search
                        className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
                        aria-hidden
                      />
                      <Input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search employee or code..."
                        className="pl-8"
                        aria-label="Search employees"
                      />
                    </div>
                    <NativeSelect
                      value={departmentFilter}
                      onChange={(e) =>
                        setDepartmentFilter(
                          e.target.value as Department | "All"
                        )
                      }
                      aria-label="Filter by department"
                      className="w-40"
                    >
                      <option value="All">All departments</option>
                      {departments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </NativeSelect>
                    <NativeSelect
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(
                          e.target.value as PayslipStatus | "All"
                        )
                      }
                      aria-label="Filter by payslip status"
                      className="w-32"
                    >
                      <option value="All">All statuses</option>
                      <option value="Issued">Issued</option>
                      <option value="Pending">Pending</option>
                      <option value="Draft">Draft</option>
                    </NativeSelect>
                  </div>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {filteredRecords.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted-foreground">
                  {runRecords.length === 0
                    ? `No individual mock rows loaded for ${activeRun.monthLabel}. Switch to December 2026 or November 2026 to inspect itemized employee rows, or view run totals in Payroll History.`
                    : "No employee salary records match your current filters."}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead className="text-right">Basic</TableHead>
                        <TableHead className="text-right">Allowances</TableHead>
                        <TableHead className="text-right">
                          Attendance Adj.
                        </TableHead>
                        <TableHead className="text-right">Deductions</TableHead>
                        <TableHead className="text-right">Gross</TableHead>
                        <TableHead className="text-right">Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Payslip</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((rec) => {
                        const adj = rec.attendanceAdjustment
                        return (
                          <TableRow key={rec.id}>
                            <TableCell>
                              <div className="min-w-40">
                                <div className="flex items-center gap-2 font-medium text-navy-900">
                                  <span>{rec.fullName}</span>
                                  {rec.employeeStatus === "Inactive" ? (
                                    <span className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">
                                      Inactive
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {rec.employeeCode} · {rec.department}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium text-navy-900">
                              {formatLkr(rec.basicSalary)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-medium text-navy-900">
                                {formatLkr(rec.allowancesTotal)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {rec.allowances.length} items
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div
                                className={cn(
                                  "font-medium",
                                  adj.adjustmentAmount < 0
                                    ? "text-danger"
                                    : "text-navy-900"
                                )}
                              >
                                {formatLkr(adj.adjustmentAmount)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {adj.presentDays}d present ·{" "}
                                {adj.holidayDaysExcluded}d hol.
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="font-medium text-navy-900">
                                {formatLkr(rec.deductionsTotal)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {rec.deductions.length} items
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium text-navy-900">
                              {formatLkr(rec.grossSalary)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-emerald">
                              {formatLkr(rec.netSalary)}
                            </TableCell>
                            <TableCell>
                              <Status tone={payslipStatusTone(rec.payslipStatus)}>
                                {rec.payslipStatus}
                              </Status>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => setPreviewRecord(rec)}
                              >
                                <Eye className="size-3.5" aria-hidden />
                                Preview
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <SectionLabel>
              {canManagePayroll
                ? "Payroll run history"
                : "My historical payslips"}
            </SectionLabel>
            <CardDescription>
              {canManagePayroll
                ? "Historical monthly payroll runs preserved across employee status and policy updates."
                : "Your past monthly payslips and disbursement status."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {canManagePayroll ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead>Pay Date</TableHead>
                      <TableHead className="text-right">Headcount</TableHead>
                      <TableHead className="text-right">Basic</TableHead>
                      <TableHead className="text-right">Allowances</TableHead>
                      <TableHead className="text-right">
                        Attendance Adj.
                      </TableHead>
                      <TableHead className="text-right">Deductions</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Net Payroll</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialPayrollRuns.map((run) => (
                      <TableRow key={run.id}>
                        <TableCell>
                          <div className="font-medium text-navy-900">
                            {run.monthLabel}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {run.periodRange}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {run.payDate}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {run.headcount}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalBasic)}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalAllowances)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium",
                            run.totalAttendanceAdjustments < 0
                              ? "text-danger"
                              : "text-emerald"
                          )}
                        >
                          {formatLkr(run.totalAttendanceAdjustments)}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalDeductions)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-navy-900">
                          {formatLkr(run.totalGross)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald">
                          {formatLkr(run.totalNet)}
                        </TableCell>
                        <TableCell>
                          <Status tone={runStatusTone(run.status)}>
                            {run.status}
                          </Status>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setSelectedRunId(run.id)
                              setActiveTab("overview")
                            }}
                          >
                            View Run
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Period</TableHead>
                      <TableHead className="text-right">Basic</TableHead>
                      <TableHead className="text-right">Allowances</TableHead>
                      <TableHead className="text-right">Deductions</TableHead>
                      <TableHead className="text-right">Net Salary</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Payslip</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialEmployeePayrollRecords
                      .filter(
                        (rec) => rec.employeeId === currentPersona.employeeId
                      )
                      .map((rec) => {
                        const run = initialPayrollRuns.find(
                          (r) => r.id === rec.runId
                        )
                        return (
                          <TableRow key={rec.id}>
                            <TableCell>
                              <div className="font-medium text-navy-900">
                                {run?.monthLabel ?? rec.runId}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Pay date: {run?.payDate ?? "—"}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              {formatLkr(rec.basicSalary)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatLkr(rec.allowancesTotal)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatLkr(rec.deductionsTotal)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-emerald">
                              {formatLkr(rec.netSalary)}
                            </TableCell>
                            <TableCell>
                              <Status tone={payslipStatusTone(rec.payslipStatus)}>
                                {rec.payslipStatus}
                              </Status>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => setPreviewRecord(rec)}
                              >
                                <Eye className="size-3.5" aria-hidden />
                                Preview
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <PayslipPreviewDialog
        open={Boolean(previewRecord)}
        onClose={() => setPreviewRecord(null)}
        record={previewRecord}
        run={previewRun}
      />
    </div>
  )
}
