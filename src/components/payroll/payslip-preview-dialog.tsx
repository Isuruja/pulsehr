"use client"

import { useState } from "react"
import { CalendarDays, CheckCircle2, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Status } from "@/components/ui/status"
import { ModalDialog } from "@/components/employees/employee-modal"
import { formatLkr } from "@/lib/payroll/calculations"
import type {
  EmployeePayrollRecord,
  PayrollRunSummary,
} from "@/lib/payroll/types"

interface PayslipPreviewDialogProps {
  open: boolean
  onClose: () => void
  record: EmployeePayrollRecord | null
  run: PayrollRunSummary | null
  currency?: string
}

export function PayslipPreviewDialog({
  open,
  onClose,
  record,
  run,
  currency = "LKR",
}: PayslipPreviewDialogProps) {
  const [downloadedNotice, setDownloadedNotice] = useState(false)

  if (!record || !run) {
    return (
      <ModalDialog open={open} onClose={onClose} title="Payslip preview">
        <p className="text-sm text-muted-foreground">No payslip selected.</p>
      </ModalDialog>
    )
  }

  const adj = record.attendanceAdjustment
  const statusTone = record.payslipStatus === "Issued" ? "positive" : "neutral"

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setDownloadedNotice(false)
        onClose()
      }}
      title={`Payslip · ${run.monthLabel}`}
      description={`${record.fullName} (${record.employeeCode}) · ${record.department}`}
      maxWidthClassName="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-line bg-canvas p-4">
          <div>
            <p className="text-sm font-semibold text-navy-900">
              PulseHR · {run.runCode}
            </p>
            <p className="text-xs text-muted-foreground">
              Pay period: {run.periodRange} · Pay date: {run.payDate}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Status tone={statusTone}>{record.payslipStatus}</Status>
            <span className="rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-navy-900">
              {record.paymentMethod}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Employee</p>
            <p className="font-medium text-navy-900">
              {record.fullName}{" "}
              <span className="text-xs text-muted-foreground">
                ({record.employeeCode})
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {record.jobTitle} · {record.department}
            </p>
          </div>
          <div className="space-y-1 sm:text-right">
            <p className="text-xs text-muted-foreground">Disbursement account</p>
            <p className="font-medium text-navy-900">
              {record.bankName} ({record.bankAccountMasked})
            </p>
            <p className="text-xs text-muted-foreground">
              Employment status: {record.employeeStatus}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-line p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Earnings &amp; Adjustments
            </h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-navy-900">Basic salary</span>
                <span className="font-medium text-navy-900">
                  {formatLkr(record.basicSalary, currency)}
                </span>
              </div>
              {record.allowances.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between"
                >
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="font-medium text-navy-900">
                    {formatLkr(item.amount, currency)}
                  </span>
                </div>
              ))}
              {adj.overtimeAmount > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Overtime ({adj.overtimeHours}h)
                  </span>
                  <span className="font-medium text-emerald">
                    {formatLkr(adj.overtimeAmount, currency)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Attendance adjustment
                </span>
                <span
                  className={
                    adj.adjustmentAmount < 0
                      ? "font-medium text-danger"
                      : "font-medium text-navy-900"
                  }
                >
                  {formatLkr(adj.adjustmentAmount, currency)}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between font-semibold text-navy-900">
                <span>Gross salary</span>
                <span>{formatLkr(record.grossSalary, currency)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-line p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Deductions &amp; Statutory
            </h3>
            <div className="mt-3 space-y-2 text-sm">
              {record.deductions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No deductions</p>
              ) : (
                record.deductions.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between"
                  >
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="font-medium text-navy-900">
                      {formatLkr(item.amount, currency)}
                    </span>
                  </div>
                ))
              )}
              <Separator />
              <div className="flex items-center justify-between font-semibold text-navy-900">
                <span>Total deductions</span>
                <span>{formatLkr(record.deductionsTotal, currency)}</span>
              </div>
              <div className="pt-1 text-xs text-muted-foreground">
                Employer contributions: EPF{" "}
                {formatLkr(record.epfEmployerAmount, currency)} · ETF{" "}
                {formatLkr(record.etfEmployerAmount, currency)}
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-line bg-canvas p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-navy-900">
                <CalendarDays className="size-3.5 text-emerald" aria-hidden />
                Attendance summary
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Present: {adj.presentDays}d · Paid leave: {adj.paidLeaveDays}d ·
                SL holidays excluded: {adj.holidayDaysExcluded}d · Unpaid:{" "}
                {adj.unpaidAbsenceDays}d
              </p>
              {adj.note ? (
                <p className="mt-1 text-xs text-muted-foreground">{adj.note}</p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald/30 bg-accent/60 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Net salary payable
            </p>
            <p className="text-xl font-semibold text-emerald">
              {formatLkr(record.netSalary, currency)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {downloadedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald">
                <CheckCircle2 className="size-4" aria-hidden />
                Print dialog opened
              </span>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDownloadedNotice(true)
                if (typeof window !== "undefined") {
                  window.print()
                }
              }}
            >
              <Printer className="size-4" aria-hidden />
              Print / Export PDF
            </Button>
          </div>
        </div>
      </div>
    </ModalDialog>
  )
}
