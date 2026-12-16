"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  Calculator,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  History,
  Lock,
  Pencil,
  Search,
  Settings2,
  ShieldAlert,
  Wallet,
} from "lucide-react"
import { cn } from "cn"
import {
  approvePayrollRunAction,
  createOrRecalculatePayrollRunAction,
  markPayrollRunPaidAction,
} from "@/app/actions/payroll-management"
import {
  PayrollPolicyDialog,
  RunPayrollDialog,
  SalaryStructureDialog,
} from "@/components/payroll/payroll-dialogs"
import { PayrollOverview } from "@/components/payroll/payroll-overview"
import { PayslipPreviewDialog } from "@/components/payroll/payslip-preview-dialog"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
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
import { departments, type Department } from "@/lib/mock-employees"
import { formatLkr } from "@/lib/payroll/calculations"
import type {
  EmployeePayrollRecord,
  PayrollEmployeeProfile,
  PayrollRunStatus,
  PayrollWorkspaceData,
  PayslipStatus,
} from "@/lib/payroll/types"

type WorkspaceTab = "overview" | "structures" | "history"

function payslipStatusTone(status: PayslipStatus) {
  if (status === "Issued") return "positive"
  return "neutral"
}

function runStatusTone(status: PayrollRunStatus) {
  if (status === "Paid" || status === "Approved") return "positive"
  return "neutral"
}

function escapeCsv(val: string | number): string {
  const s = String(val)
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function PayrollWorkspace({
  initialData,
}: {
  initialData: PayrollWorkspaceData
}) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview")
  const [selectedRunId, setSelectedRunId] = useState<string>(
    initialData.runs[0]?.id ?? ""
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
  const [editingEmployee, setEditingEmployee] =
    useState<PayrollEmployeeProfile | null>(null)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [runModalOpen, setRunModalOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const activeRun = useMemo(
    () =>
      initialData.runs.find((run) => run.id === selectedRunId) ??
      initialData.runs[0] ??
      null,
    [initialData.runs, selectedRunId]
  )

  const runRecords = useMemo(() => {
    if (!activeRun) return []
    return initialData.records.filter((rec) => rec.runId === activeRun.id)
  }, [activeRun, initialData.records])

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

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return initialData.employees.filter((emp) => {
      if (departmentFilter !== "All" && emp.department !== departmentFilter) {
        return false
      }
      if (!query) return true
      return (
        emp.name.toLowerCase().includes(query) ||
        emp.employeeCode.toLowerCase().includes(query) ||
        emp.jobTitle.toLowerCase().includes(query)
      )
    })
  }, [initialData.employees, departmentFilter, searchQuery])

  const previewRun = useMemo(() => {
    if (!previewRecord) return activeRun
    return (
      initialData.runs.find((run) => run.id === previewRecord.runId) ?? activeRun
    )
  }, [previewRecord, initialData.runs, activeRun])

  const currency = initialData.policy.currency || "LKR"

  function handleExportCsv() {
    if (!activeRun || filteredRecords.length === 0) return
    const headers = [
      "Run Code",
      "Employee Code",
      "Full Name",
      "Department",
      "Basic Salary",
      "Allowances",
      "Overtime Hours",
      "Overtime Amount",
      "Attendance Adj",
      "Deductions",
      "EPF Employee",
      "EPF Employer",
      "ETF Employer",
      "Gross Salary",
      "Net Salary",
      "Payslip Status",
    ]
    const rows = filteredRecords.map((r) => [
      activeRun.runCode,
      r.employeeCode,
      r.fullName,
      r.department,
      r.basicSalary,
      r.allowancesTotal,
      r.attendanceAdjustment.overtimeHours,
      r.attendanceAdjustment.overtimeAmount,
      r.attendanceAdjustment.adjustmentAmount,
      r.deductionsTotal,
      r.epfEmployeeAmount,
      r.epfEmployerAmount,
      r.etfEmployerAmount,
      r.grossSalary,
      r.netSalary,
      r.payslipStatus,
    ])
    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsv).join(","))
      .join("\n")

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `pulsehr-${activeRun.runCode.toLowerCase()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setNotice(
      `Exported ${filteredRecords.length} payroll records for ${activeRun.monthLabel}.`
    )
  }

  function handleRecalculateDraft() {
    if (!activeRun || activeRun.status !== "Draft") return
    const [yearStr, monthStr] = activeRun.periodStart.split("-")
    setErrorNotice(null)
    setNotice(null)
    startTransition(async () => {
      const res = await createOrRecalculatePayrollRunAction({
        year: Number(yearStr),
        month: Number(monthStr),
        payDate: activeRun.payDate,
        notes: activeRun.notes,
      })
      if (!res.ok) {
        setErrorNotice(res.error)
        return
      }
      setNotice(
        `Recalculated Draft payroll for ${activeRun.monthLabel} (${res.data.headcount} employees).`
      )
      router.refresh()
    })
  }

  function handleApproveRun() {
    if (!activeRun || activeRun.status !== "Draft") return
    setErrorNotice(null)
    setNotice(null)
    startTransition(async () => {
      const res = await approvePayrollRunAction(activeRun.id)
      if (!res.ok) {
        setErrorNotice(res.error)
        return
      }
      setNotice(
        `Approved and locked ${activeRun.monthLabel}. All payslips are now Issued and protected from silent changes.`
      )
      router.refresh()
    })
  }

  function handleMarkPaid() {
    if (!activeRun || activeRun.status !== "Approved") return
    setErrorNotice(null)
    setNotice(null)
    startTransition(async () => {
      const res = await markPayrollRunPaidAction(activeRun.id)
      if (!res.ok) {
        setErrorNotice(res.error)
        return
      }
      setNotice(`Marked ${activeRun.monthLabel} as Paid (immutable).`)
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll"
        description="Monthly payroll calculations using basic salary, allowances, deductions, attendance, approved leave, applicable Sri Lankan holidays, and optional overtime."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPolicyOpen(true)}
            >
              <Settings2 className="size-4" aria-hidden />
              Salary Policy
            </Button>
            {initialData.canManagePayroll ? (
              <Button type="button" onClick={() => setRunModalOpen(true)}>
                <Calculator className="size-4" aria-hidden />
                Calculate Payroll
              </Button>
            ) : null}
            {activeRun && filteredRecords.length > 0 ? (
              <Button type="button" variant="outline" onClick={handleExportCsv}>
                <Download className="size-4" aria-hidden />
                Export CSV
              </Button>
            ) : null}
          </div>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald/30 bg-accent/60 px-4 py-2.5 text-sm text-navy-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald" aria-hidden />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-muted-foreground hover:text-navy-900"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {errorNotice ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="size-4" aria-hidden />
            {errorNotice}
          </span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="text-xs font-medium hover:underline"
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
              Monthly Overview &amp; Salaries
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("structures")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "structures"
                  ? "bg-surface text-navy-900 shadow-xs"
                  : "text-muted-foreground hover:text-navy-900"
              )}
            >
              <Wallet className="size-3.5" aria-hidden />
              Salary Structures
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

          {initialData.runs.length > 0 && activeRun ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor="payroll-month-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Period
              </label>
              <NativeSelect
                id="payroll-month-select"
                value={activeRun.id}
                onChange={(e) => {
                  setSelectedRunId(e.target.value)
                  setNotice(null)
                  setErrorNotice(null)
                }}
                className="h-8 w-48 text-xs"
              >
                {initialData.runs.map((run) => (
                  <option key={run.id} value={run.id}>
                    {run.monthLabel} ({run.status})
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
        </div>

        {activeRun && initialData.canManagePayroll ? (
          <div className="flex flex-wrap items-center gap-2">
            {activeRun.status === "Draft" ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={handleRecalculateDraft}
                >
                  <Calculator className="size-3.5" aria-hidden />
                  Recalculate Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleApproveRun}
                >
                  <Lock className="size-3.5" aria-hidden />
                  Approve &amp; Lock
                </Button>
              </>
            ) : activeRun.status === "Approved" ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald/30 bg-accent/50 px-2.5 py-1 text-xs font-medium text-emerald">
                  <Lock className="size-3.5" aria-hidden />
                  Finalized · Protected
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleMarkPaid}
                >
                  Mark as Paid
                </Button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald/30 bg-accent/50 px-2.5 py-1 text-xs font-medium text-emerald">
                <Lock className="size-3.5" aria-hidden />
                Paid · Immutable
              </span>
            )}
          </div>
        ) : null}
      </div>

      {activeTab === "overview" ? (
        !activeRun ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-sm font-medium text-navy-900">
                No payroll runs calculated yet.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                First ensure employees have Salary Structures configured, then
                click Calculate Payroll to generate a Draft monthly run.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("structures")}
                >
                  Configure Salary Structures
                </Button>
                {initialData.canManagePayroll ? (
                  <Button type="button" onClick={() => setRunModalOpen(true)}>
                    Calculate Payroll
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <PayrollOverview
              activeRun={activeRun}
              runs={initialData.runs}
              currency={currency}
            />

            <Card>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <SectionLabel>
                      Employee salary table · {activeRun.monthLabel}
                    </SectionLabel>
                    <CardDescription className="mt-1">
                      Itemized basic salary, allowances, overtime, attendance &amp;
                      leave adjustments, and statutory deductions.
                    </CardDescription>
                  </div>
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
                </div>
              </CardHeader>
              <CardContent>
                {filteredRecords.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted-foreground">
                    No employee salary records match your current filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead className="text-right">Basic</TableHead>
                          <TableHead className="text-right">
                            Allowances
                          </TableHead>
                          <TableHead className="text-right">Overtime</TableHead>
                          <TableHead className="text-right">
                            Attendance Adj.
                          </TableHead>
                          <TableHead className="text-right">
                            Deductions
                          </TableHead>
                          <TableHead className="text-right">Gross</TableHead>
                          <TableHead className="text-right">
                            Net Salary
                          </TableHead>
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
                                {formatLkr(rec.basicSalary, currency)}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="font-medium text-navy-900">
                                  {formatLkr(rec.allowancesTotal, currency)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {rec.allowances.length} items
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="font-medium text-navy-900">
                                  {formatLkr(adj.overtimeAmount, currency)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {adj.overtimeHours}h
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
                                  {formatLkr(adj.adjustmentAmount, currency)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {adj.presentDays}d pres · {adj.paidLeaveDays}d
                                  lv · {adj.holidayDaysExcluded}d hol
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="font-medium text-navy-900">
                                  {formatLkr(rec.deductionsTotal, currency)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {rec.deductions.length} items
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-medium text-navy-900">
                                {formatLkr(rec.grossSalary, currency)}
                              </TableCell>
                              <TableCell className="text-right font-semibold text-emerald">
                                {formatLkr(rec.netSalary, currency)}
                              </TableCell>
                              <TableCell>
                                <Status
                                  tone={payslipStatusTone(rec.payslipStatus)}
                                >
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
        )
      ) : activeTab === "structures" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <SectionLabel>Employee Salary Structures</SectionLabel>
                <CardDescription>
                  Configure basic salary, itemized allowances, fixed deductions,
                  and EPF/ETF applicability per employee.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employees..."
                  className="pl-8"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredEmployees.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted-foreground">
                No employees found in your scope.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Basic Salary</TableHead>
                      <TableHead className="text-right">Allowances</TableHead>
                      <TableHead className="text-right">
                        Fixed Deductions
                      </TableHead>
                      <TableHead>EPF / ETF</TableHead>
                      <TableHead>Effective From</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEmployees.map((emp) => {
                      const sal = emp.salaryStructure
                      const allowancesSum =
                        sal?.allowances.reduce((s, a) => s + a.amount, 0) ?? 0
                      const deductionsSum =
                        sal?.fixedDeductions.reduce(
                          (s, d) => s + d.amount,
                          0
                        ) ?? 0
                      return (
                        <TableRow key={emp.id}>
                          <TableCell>
                            <div className="font-medium text-navy-900">
                              {emp.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {emp.employeeCode} · {emp.department}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Status
                              tone={
                                emp.status === "Active" ? "positive" : "neutral"
                              }
                            >
                              {emp.status}
                            </Status>
                          </TableCell>
                          <TableCell className="text-right font-medium text-navy-900">
                            {sal ? formatLkr(sal.basicSalary, currency) : "—"}
                          </TableCell>
                          <TableCell className="text-right text-navy-900">
                            {sal ? formatLkr(allowancesSum, currency) : "—"}
                          </TableCell>
                          <TableCell className="text-right text-navy-900">
                            {sal ? formatLkr(deductionsSum, currency) : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {sal
                              ? `${sal.epfApplicable ? "EPF" : "No EPF"} · ${sal.etfApplicable ? "ETF" : "No ETF"}`
                              : "Not set"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {sal?.effectiveFrom ?? "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {initialData.canManagePayroll ? (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => setEditingEmployee(emp)}
                              >
                                <Pencil className="size-3.5" aria-hidden />
                                {sal ? "Edit" : "Set Salary"}
                              </Button>
                            ) : null}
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
      ) : (
        <Card>
          <CardHeader>
            <SectionLabel>Payroll run history</SectionLabel>
            <CardDescription>
              Historical monthly payroll runs preserved across employee status
              and policy updates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {initialData.runs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted-foreground">
                No payroll runs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead>Pay Date</TableHead>
                      <TableHead className="text-right">Headcount</TableHead>
                      <TableHead className="text-right">Basic</TableHead>
                      <TableHead className="text-right">Allowances</TableHead>
                      <TableHead className="text-right">Overtime</TableHead>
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
                    {initialData.runs.map((run) => (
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
                          {formatLkr(run.totalBasic, currency)}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalAllowances, currency)}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalOvertime, currency)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium",
                            run.totalAttendanceAdjustments < 0
                              ? "text-danger"
                              : "text-emerald"
                          )}
                        >
                          {formatLkr(run.totalAttendanceAdjustments, currency)}
                        </TableCell>
                        <TableCell className="text-right text-navy-900">
                          {formatLkr(run.totalDeductions, currency)}
                        </TableCell>
                        <TableCell className="text-right font-medium text-navy-900">
                          {formatLkr(run.totalGross, currency)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald">
                          {formatLkr(run.totalNet, currency)}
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
            )}
          </CardContent>
        </Card>
      )}

      <PayslipPreviewDialog
        open={Boolean(previewRecord)}
        onClose={() => setPreviewRecord(null)}
        record={previewRecord}
        run={previewRun}
        currency={currency}
      />

      <PayrollPolicyDialog
        key={JSON.stringify(initialData.policy)}
        open={policyOpen}
        onClose={() => setPolicyOpen(false)}
        policy={initialData.policy}
        canEdit={initialData.canEditCompanyPolicy}
        onSaved={(msg) => {
          setNotice(msg)
          router.refresh()
        }}
      />

      <SalaryStructureDialog
        key={editingEmployee?.id ?? "none"}
        open={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        employee={editingEmployee}
        onSaved={(msg) => {
          setNotice(msg)
          router.refresh()
        }}
      />

      <RunPayrollDialog
        open={runModalOpen}
        onClose={() => setRunModalOpen(false)}
        policy={initialData.policy}
        employees={initialData.employees}
        onCompleted={(runId, msg) => {
          setSelectedRunId(runId)
          setActiveTab("overview")
          setNotice(msg)
          router.refresh()
        }}
      />
    </div>
  )
}
