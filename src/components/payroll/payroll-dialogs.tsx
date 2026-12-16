"use client"

import { useState, useTransition } from "react"
import { Plus, Trash2 } from "lucide-react"
import { ModalDialog } from "@/components/employees/employee-modal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import {
  createOrRecalculatePayrollRunAction,
  savePayrollPolicyAction,
  upsertEmployeeSalaryStructureAction,
} from "@/app/actions/payroll-management"
import type {
  PaymentMethod,
  PayrollEmployeeProfile,
  PayrollLineItem,
  PayrollPolicy,
  UnpaidAbsenceDeductionMode,
} from "@/lib/payroll/types"

interface PayrollPolicyDialogProps {
  open: boolean
  onClose: () => void
  policy: PayrollPolicy
  canEdit: boolean
  onSaved: (message: string) => void
}

export function PayrollPolicyDialog({
  open,
  onClose,
  policy,
  canEdit,
  onSaved,
}: PayrollPolicyDialogProps) {
  const [form, setForm] = useState<PayrollPolicy>(policy)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!canEdit) return
    setError(null)

    startTransition(async () => {
      const res = await savePayrollPolicyAction(form)
      if (!res.ok) {
        setError(res.error)
        return
      }
      onSaved("Salary & payroll policy updated in Supabase.")
      onClose()
    })
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Configurable Salary & Payroll Policy"
      description={
        canEdit
          ? "Changes apply to future Draft payroll calculations. Finalized (Approved/Paid) runs remain locked."
          : "Viewing organization payroll policy. Only Admins may modify company-wide policy settings."
      }
      maxWidthClassName="max-w-2xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="pol-epf-emp">EPF Employee (%)</Label>
            <Input
              id="pol-epf-emp"
              type="number"
              step="0.1"
              min="0"
              disabled={!canEdit}
              value={form.epfEmployeeRate}
              onChange={(e) =>
                setForm({ ...form, epfEmployeeRate: Number(e.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pol-epf-er">EPF Employer (%)</Label>
            <Input
              id="pol-epf-er"
              type="number"
              step="0.1"
              min="0"
              disabled={!canEdit}
              value={form.epfEmployerRate}
              onChange={(e) =>
                setForm({ ...form, epfEmployerRate: Number(e.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pol-etf-er">ETF Employer (%)</Label>
            <Input
              id="pol-etf-er"
              type="number"
              step="0.1"
              min="0"
              disabled={!canEdit}
              value={form.etfEmployerRate}
              onChange={(e) =>
                setForm({ ...form, etfEmployerRate: Number(e.target.value) })
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="pol-payday">Default Pay Day of Month</Label>
            <Input
              id="pol-payday"
              type="number"
              min="1"
              max="31"
              disabled={!canEdit}
              value={form.payDayOfMonth}
              onChange={(e) =>
                setForm({ ...form, payDayOfMonth: Number(e.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pol-absence-mode">Unpaid Absence Deduction</Label>
            <NativeSelect
              id="pol-absence-mode"
              disabled={!canEdit}
              value={form.unpaidAbsenceDeductionMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  unpaidAbsenceDeductionMode: e.target
                    .value as UnpaidAbsenceDeductionMode,
                })
              }
            >
              <option value="prorated_basic">Prorated Basic Salary</option>
              <option value="prorated_basic_and_allowances">
                Prorated Basic + Allowances
              </option>
              <option value="none">No Attendance Deduction</option>
            </NativeSelect>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-canvas p-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.includeAttendanceAdjustments}
              onChange={(e) =>
                setForm({
                  ...form,
                  includeAttendanceAdjustments: e.target.checked,
                })
              }
            />
            Include attendance adjustments
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.autoDeductNoPayLeave}
              onChange={(e) =>
                setForm({ ...form, autoDeductNoPayLeave: e.target.checked })
              }
            />
            Auto-deduct approved No-Pay Leave
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.epfIncludeAllowances}
              onChange={(e) =>
                setForm({ ...form, epfIncludeAllowances: e.target.checked })
              }
            />
            Include allowances in EPF/ETF base
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.overtimeEnabled}
              onChange={(e) =>
                setForm({ ...form, overtimeEnabled: e.target.checked })
              }
            />
            Enable optional overtime calculation
          </label>
        </div>

        {form.overtimeEnabled ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pol-ot-mult">Overtime Rate Multiplier</Label>
              <Input
                id="pol-ot-mult"
                type="number"
                step="0.1"
                min="1"
                disabled={!canEdit}
                value={form.overtimeRateMultiplier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    overtimeRateMultiplier: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pol-std-hours">Standard Daily Hours</Label>
              <Input
                id="pol-std-hours"
                type="number"
                step="0.5"
                min="1"
                disabled={!canEdit}
                value={form.standardDailyHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    standardDailyHours: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-2 rounded-lg border border-line p-3">
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.lateDeductionEnabled}
              onChange={(e) =>
                setForm({ ...form, lateDeductionEnabled: e.target.checked })
              }
            />
            Enable late arrival penalty
          </label>
          {form.lateDeductionEnabled ? (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="pol-late-thresh">
                  Free Late Arrivals / Month
                </Label>
                <Input
                  id="pol-late-thresh"
                  type="number"
                  min="0"
                  disabled={!canEdit}
                  value={form.lateThresholdCount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lateThresholdCount: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pol-late-penalty">
                  Penalty per Extra Late ({form.currency})
                </Label>
                <Input
                  id="pol-late-penalty"
                  type="number"
                  min="0"
                  disabled={!canEdit}
                  value={form.latePenaltyAmount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      latePenaltyAmount: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {canEdit ? "Cancel" : "Close"}
          </Button>
          {canEdit ? (
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Policy"}
            </Button>
          ) : null}
        </div>
      </form>
    </ModalDialog>
  )
}

interface SalaryStructureDialogProps {
  open: boolean
  onClose: () => void
  employee: PayrollEmployeeProfile | null
  onSaved: (message: string) => void
}

export function SalaryStructureDialog({
  open,
  onClose,
  employee,
  onSaved,
}: SalaryStructureDialogProps) {
  const existing = employee?.salaryStructure
  const [basicSalary, setBasicSalary] = useState(
    existing ? String(existing.basicSalary) : ""
  )
  const [allowances, setAllowances] = useState<PayrollLineItem[]>(
    existing?.allowances ?? []
  )
  const [fixedDeductions, setFixedDeductions] = useState<PayrollLineItem[]>(
    existing?.fixedDeductions ?? []
  )
  const [bankName, setBankName] = useState(existing?.bankName ?? "")
  const [bankAccountMasked, setBankAccountMasked] = useState(
    existing?.bankAccountMasked ?? ""
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existing?.paymentMethod ?? "Bank Transfer"
  )
  const [epfApplicable, setEpfApplicable] = useState(
    existing?.epfApplicable ?? true
  )
  const [etfApplicable, setEtfApplicable] = useState(
    existing?.etfApplicable ?? true
  )
  const [effectiveFrom, setEffectiveFrom] = useState(
    existing?.effectiveFrom ?? new Date().toISOString().slice(0, 10)
  )
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  if (!employee) return null

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!employee) return
    setError(null)

    startTransition(async () => {
      const res = await upsertEmployeeSalaryStructureAction({
        employeeId: employee.id,
        basicSalary: Number(basicSalary) || 0,
        allowances,
        fixedDeductions,
        bankName,
        bankAccountMasked,
        paymentMethod,
        epfApplicable,
        etfApplicable,
        effectiveFrom,
      })

      if (!res.ok) {
        setError(res.error)
        return
      }
      onSaved(`Saved salary structure for ${employee.name}.`)
      onClose()
    })
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Salary Structure · ${employee.name}`}
      description={`${employee.employeeCode} · ${employee.department} · ${employee.jobTitle}`}
      maxWidthClassName="max-w-2xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="sal-basic">Basic Salary (LKR)</Label>
            <Input
              id="sal-basic"
              type="number"
              min="0"
              step="0.01"
              required
              value={basicSalary}
              onChange={(e) => setBasicSalary(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sal-effective">Effective From</Label>
            <Input
              id="sal-effective"
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Allowances</Label>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() =>
                setAllowances([...allowances, { label: "", amount: 0 }])
              }
            >
              <Plus className="size-3.5" aria-hidden />
              Add Allowance
            </Button>
          </div>
          {allowances.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                placeholder="Allowance label (e.g. Transport)"
                value={item.label}
                onChange={(e) => {
                  const next = [...allowances]
                  next[idx] = { ...next[idx], label: e.target.value }
                  setAllowances(next)
                }}
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                className="w-36"
                value={item.amount}
                onChange={(e) => {
                  const next = [...allowances]
                  next[idx] = {
                    ...next[idx],
                    amount: Number(e.target.value) || 0,
                  }
                  setAllowances(next)
                }}
              />
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() =>
                  setAllowances(allowances.filter((_, i) => i !== idx))
                }
              >
                <Trash2 className="size-3.5 text-danger" aria-hidden />
              </Button>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Fixed Deductions (e.g. APIT, Loan)</Label>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() =>
                setFixedDeductions([
                  ...fixedDeductions,
                  { label: "", amount: 0 },
                ])
              }
            >
              <Plus className="size-3.5" aria-hidden />
              Add Deduction
            </Button>
          </div>
          {fixedDeductions.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                placeholder="Deduction label (e.g. APIT Income Tax)"
                value={item.label}
                onChange={(e) => {
                  const next = [...fixedDeductions]
                  next[idx] = { ...next[idx], label: e.target.value }
                  setFixedDeductions(next)
                }}
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                className="w-36"
                value={item.amount}
                onChange={(e) => {
                  const next = [...fixedDeductions]
                  next[idx] = {
                    ...next[idx],
                    amount: Number(e.target.value) || 0,
                  }
                  setFixedDeductions(next)
                }}
              />
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() =>
                  setFixedDeductions(
                    fixedDeductions.filter((_, i) => i !== idx)
                  )
                }
              >
                <Trash2 className="size-3.5 text-danger" aria-hidden />
              </Button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="sal-bank">Bank Name</Label>
            <Input
              id="sal-bank"
              placeholder="Commercial Bank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sal-acct">Account (Masked)</Label>
            <Input
              id="sal-acct"
              placeholder="•••• 4821"
              value={bankAccountMasked}
              onChange={(e) => setBankAccountMasked(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sal-method">Payment Method</Label>
            <NativeSelect
              id="sal-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
            >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
            </NativeSelect>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              checked={epfApplicable}
              onChange={(e) => setEpfApplicable(e.target.checked)}
            />
            EPF Applicable
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-navy-900">
            <input
              type="checkbox"
              checked={etfApplicable}
              onChange={(e) => setEtfApplicable(e.target.checked)}
            />
            ETF Applicable
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save Salary Structure"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  )
}

interface RunPayrollDialogProps {
  open: boolean
  onClose: () => void
  policy: PayrollPolicy
  employees: PayrollEmployeeProfile[]
  onCompleted: (runId: string, message: string) => void
}

export function RunPayrollDialog({
  open,
  onClose,
  policy,
  employees,
  onCompleted,
}: RunPayrollDialogProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getUTCFullYear())
  const [month, setMonth] = useState(now.getUTCMonth() + 1)
  const [notes, setNotes] = useState("")
  const [overtimeHoursMap, setOvertimeHoursMap] = useState<
    Record<string, string>
  >({})
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const eligibleEmployees = employees.filter(
    (e) => e.status === "Active" && e.salaryStructure !== null
  )

  function handleRun(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const overtimeHoursByEmployeeId: Record<string, number> = {}
    for (const [empId, val] of Object.entries(overtimeHoursMap)) {
      const trimmed = val.trim()
      if (trimmed !== "") {
        const parsed = Number(trimmed)
        if (Number.isFinite(parsed) && parsed >= 0) {
          overtimeHoursByEmployeeId[empId] = parsed
        }
      }
    }

    startTransition(async () => {
      const res = await createOrRecalculatePayrollRunAction({
        year,
        month,
        notes,
        overtimeHoursByEmployeeId:
          Object.keys(overtimeHoursByEmployeeId).length > 0
            ? overtimeHoursByEmployeeId
            : undefined,
      })

      if (!res.ok) {
        setError(res.error)
        return
      }
      onCompleted(
        res.data.runId,
        `Calculated Draft payroll for ${res.data.headcount} employees.`
      )
      onClose()
    })
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Calculate Monthly Payroll Run"
      description="Computes Draft salaries from basic pay, allowances, fixed deductions, attendance, approved leave, applicable Sri Lankan holidays, and optional overtime."
      maxWidthClassName="max-w-xl"
    >
      <form onSubmit={handleRun} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="run-month">Month</Label>
            <NativeSelect
              id="run-month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={m}>
                  {new Intl.DateTimeFormat("en-US", { month: "long" }).format(
                    new Date(Date.UTC(2026, m - 1, 1))
                  )}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="run-year">Year</Label>
            <Input
              id="run-year"
              type="number"
              min="2020"
              max="2100"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="run-notes">Run Notes (optional)</Label>
          <Input
            id="run-notes"
            placeholder="e.g. December 2026 monthly payroll"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {policy.overtimeEnabled && eligibleEmployees.length > 0 ? (
          <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
            <p className="text-xs font-medium text-navy-900">
              Optional Overtime Hours Override (leave blank to auto-derive from
              attendance &gt; {policy.standardDailyHours}h/day)
            </p>
            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {eligibleEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate text-navy-900">
                    {emp.name} ({emp.employeeCode})
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="Auto"
                    className="h-7 w-24 text-xs"
                    value={overtimeHoursMap[emp.id] ?? ""}
                    onChange={(e) =>
                      setOvertimeHoursMap({
                        ...overtimeHoursMap,
                        [emp.id]: e.target.value,
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Calculating..." : "Calculate Draft Run"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  )
}
