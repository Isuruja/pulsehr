"use client"

import {
  Briefcase,
  Building2,
  Calendar,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserCheck,
  UserMinus,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Status } from "@/components/ui/status"
import { ModalDialog } from "@/components/employees/employee-modal"
import type { Employee } from "@/lib/mock-employees"

interface EmployeeProfileDialogProps {
  employee: Employee | null
  canEdit?: boolean
  canToggleStatus?: boolean
  onClose: () => void
  onEdit: (employee: Employee) => void
  onToggleStatus: (employee: Employee) => void
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium text-navy-900">{value}</p>
      </div>
    </div>
  )
}

function EmployeeProfileDialog({
  employee,
  canEdit = true,
  canToggleStatus = true,
  onClose,
  onEdit,
  onToggleStatus,
}: EmployeeProfileDialogProps) {
  const isActive = employee?.status === "Active"

  return (
    <ModalDialog
      open={employee !== null}
      onClose={onClose}
      title="Employee profile"
      description={
        employee
          ? `${employee.employeeCode} · ${employee.department}`
          : undefined
      }
      maxWidthClassName="max-w-2xl"
    >
      {employee ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-sm font-semibold text-white">
                {getInitials(employee.fullName)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-navy-900">
                    {employee.fullName}
                  </h3>
                  <Badge variant="secondary">{employee.role}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {employee.jobTitle} ·{" "}
                  <span className="font-mono text-xs">
                    {employee.employeeCode}
                  </span>
                </p>
              </div>
            </div>
            <Status tone={isActive ? "positive" : "neutral"}>
              {employee.status}
            </Status>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow icon={Mail} label="Work email" value={employee.email} />
            <DetailRow icon={Phone} label="Phone" value={employee.phone} />
            <DetailRow
              icon={Building2}
              label="Department"
              value={employee.department}
            />
            <DetailRow
              icon={ShieldCheck}
              label="System role"
              value={employee.role}
            />
            <DetailRow
              icon={Briefcase}
              label="Employment type"
              value={employee.employmentType}
            />
            <DetailRow
              icon={Calendar}
              label="Start date"
              value={employee.startDate}
            />
            <DetailRow
              icon={MapPin}
              label="Work location"
              value={employee.location}
            />
            <DetailRow
              icon={UserCheck}
              label="Reporting manager"
              value={employee.manager}
            />
          </div>

          {employee.notes ? (
            <div className="rounded-lg border border-line bg-canvas p-3.5">
              <p className="text-xs font-medium text-navy-900">Notes</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {employee.notes}
              </p>
            </div>
          ) : null}

          <div className="rounded-lg border border-line bg-canvas p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-navy-900">
                Preserved workforce history
              </p>
              {!isActive && employee.deactivatedAt ? (
                <span className="text-xs text-muted-foreground">
                  Deactivated on {employee.deactivatedAt}
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Attendance</p>
                <p className="text-base font-semibold text-navy-900">
                  {employee.historySummary.attendanceDays} days
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Leave taken</p>
                <p className="text-base font-semibold text-navy-900">
                  {employee.historySummary.leaveTakenDays} days
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Payroll runs</p>
                <p className="text-base font-semibold text-navy-900">
                  {employee.historySummary.payrollRuns} runs
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            {canToggleStatus ? (
              <Button
                type="button"
                variant={isActive ? "destructive" : "outline"}
                onClick={() => onToggleStatus(employee)}
              >
                {isActive ? (
                  <>
                    <UserMinus />
                    Deactivate employee
                  </>
                ) : (
                  <>
                    <UserCheck />
                    Activate employee
                  </>
                )}
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                Protected account · status managed by Admin
              </span>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              {canEdit ? (
                <Button type="button" onClick={() => onEdit(employee)}>
                  <Pencil />
                  Edit details
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  )
}

export { EmployeeProfileDialog }
