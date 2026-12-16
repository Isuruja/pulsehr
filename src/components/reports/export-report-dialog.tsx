"use client"

import { useState } from "react"
import { Download, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react"
import { ModalDialog } from "@/components/employees/employee-modal"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import type { ExportFormat, ReportCategory } from "@/lib/reports/types"

interface ExportReportDialogProps {
  open: boolean
  onClose: () => void
  defaultCategory: ReportCategory
  defaultFromMonth: string
  defaultToMonth: string
  defaultDepartment: string
  departments: string[]
  canViewPayroll: boolean
  maxMonth: string
  onExport: (params: {
    category: ReportCategory | "all"
    format: ExportFormat
    fromMonth: string
    toMonth: string
    department: string
    includeDeactivated: boolean
    includeHolidayNotes: boolean
  }) => void
}

const categoryLabels: Record<ReportCategory | "all", string> = {
  attendance: "Attendance Report",
  employees: "Employee Directory & History Report",
  leave: "Leave & Holiday Exclusion Report",
  payroll: "Payroll & Salary Summary Report",
  all: "All Monthly Statistics Summary",
}

export function ExportReportDialog({
  open,
  onClose,
  defaultCategory,
  defaultFromMonth,
  defaultToMonth,
  defaultDepartment,
  departments,
  canViewPayroll,
  maxMonth,
  onExport,
}: ExportReportDialogProps) {
  const [category, setCategory] = useState<ReportCategory | "all">(
    !canViewPayroll && defaultCategory === "payroll"
      ? "attendance"
      : defaultCategory
  )
  const [format, setFormat] = useState<ExportFormat>("CSV")
  const [fromMonth, setFromMonth] = useState(defaultFromMonth)
  const [toMonth, setToMonth] = useState(defaultToMonth)
  const [department, setDepartment] = useState<string>(defaultDepartment)
  const [includeDeactivated, setIncludeDeactivated] = useState(true)
  const [includeHolidayNotes, setIncludeHolidayNotes] = useState(true)

  const availableCategories = (
    Object.keys(categoryLabels) as Array<ReportCategory | "all">
  ).filter((key) => canViewPayroll || key !== "payroll")

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    onExport({
      category,
      format,
      fromMonth,
      toMonth,
      department,
      includeDeactivated,
      includeHolidayNotes,
    })
    onClose()
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Export report"
      description="Generate a formatted report package for the selected date range and department scope."
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormGrid>
          <Field
            label="Report category"
            htmlFor="export-category"
            className="md:col-span-2"
          >
            <NativeSelect
              id="export-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ReportCategory | "all")
              }
            >
              {availableCategories.map((key) => (
                <option key={key} value={key}>
                  {categoryLabels[key]}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="From month" htmlFor="export-from">
            <Input
              id="export-from"
              type="month"
              value={fromMonth}
              max={maxMonth}
              onChange={(e) => setFromMonth(e.target.value)}
            />
          </Field>

          <Field label="To month" htmlFor="export-to">
            <Input
              id="export-to"
              type="month"
              value={toMonth}
              max={maxMonth}
              onChange={(e) => setToMonth(e.target.value)}
            />
          </Field>

          <Field label="Department" htmlFor="export-dept">
            <NativeSelect
              id="export-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="File format" htmlFor="export-format">
            <NativeSelect
              id="export-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              <option value="CSV">CSV (.csv) — Instant download</option>
              <option value="XLSX">Excel Workbook (.xlsx)</option>
              <option value="PDF">PDF Summary (.pdf)</option>
            </NativeSelect>
          </Field>
        </FormGrid>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
          <p className="text-xs font-medium text-navy-900">Report options</p>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={includeHolidayNotes}
              onChange={(e) => setIncludeHolidayNotes(e.target.checked)}
              className="size-3.5 accent-emerald"
            />
            Include Sri Lankan holiday exclusion counts
          </label>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={includeDeactivated}
              onChange={(e) => setIncludeDeactivated(e.target.checked)}
              className="size-3.5 accent-emerald"
            />
            Retain deactivated employee history in records
          </label>
          <p className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-emerald" aria-hidden />
            Biometric face images and embeddings are never included in exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {format === "CSV" ? (
              <Download className="size-4" aria-hidden />
            ) : format === "XLSX" ? (
              <FileSpreadsheet className="size-4" aria-hidden />
            ) : (
              <FileText className="size-4" aria-hidden />
            )}
            Generate {format}
          </Button>
        </div>
      </form>
    </ModalDialog>
  )
}
