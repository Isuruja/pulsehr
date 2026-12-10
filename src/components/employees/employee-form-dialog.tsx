"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Field, FormGrid } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { ModalDialog } from "@/components/employees/employee-modal"
import {
  departments,
  employeeRoles,
  employmentTypes,
  type Employee,
  type EmployeeRole,
  type EmploymentType,
} from "@/lib/mock-employees"

export interface EmployeeFormValues {
  employeeCode: string
  fullName: string
  email: string
  phone: string
  department: string
  role: EmployeeRole
  jobTitle: string
  startDate: string
  location: string
  manager: string
  employmentType: EmploymentType
  notes: string
}

interface EmployeeFormDialogProps {
  open: boolean
  employee: Employee | null
  suggestedCode: string
  canManageRoles?: boolean
  allowedDepartments?: string[]
  isSubmitting?: boolean
  serverError?: string | null
  onClose: () => void
  onSubmit: (values: EmployeeFormValues) => void | Promise<void>
}

type FormErrors = Partial<Record<keyof EmployeeFormValues, string>>

function EmployeeFormBody({
  employee,
  suggestedCode,
  canManageRoles,
  allowedDepartments,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: {
  employee: Employee | null
  suggestedCode: string
  canManageRoles: boolean
  allowedDepartments: string[]
  isSubmitting: boolean
  serverError: string | null
  onClose: () => void
  onSubmit: (values: EmployeeFormValues) => void | Promise<void>
}) {
  const isEditing = employee !== null
  const availableDepartments =
    allowedDepartments.length > 0
      ? Array.from(
          new Set([
            ...allowedDepartments,
            ...(employee?.department ? [employee.department] : []),
          ])
        )
      : [...departments]

  const [values, setValues] = useState<EmployeeFormValues>(() => ({
    employeeCode: employee?.employeeCode ?? suggestedCode,
    fullName: employee?.fullName ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone === "—" ? "" : (employee?.phone ?? ""),
    department: employee?.department ?? availableDepartments[0] ?? "Engineering",
    role: employee?.role ?? "Employee",
    jobTitle: employee?.jobTitle ?? "",
    startDate: employee?.startDate ?? new Date().toISOString().slice(0, 10),
    location: employee?.location ?? "Colombo HQ",
    manager: employee?.manager === "—" ? "" : (employee?.manager ?? ""),
    employmentType: employee?.employmentType ?? "Full-time",
    notes: employee?.notes ?? "",
  }))
  const [errors, setErrors] = useState<FormErrors>({})

  function updateField<K extends keyof EmployeeFormValues>(
    key: K,
    value: EmployeeFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }))
    }
  }

  function validate(): FormErrors {
    const next: FormErrors = {}
    if (!values.fullName.trim()) next.fullName = "Full name is required."
    if (!values.employeeCode.trim()) {
      next.employeeCode = "Employee ID is required."
    }
    const emailTrimmed = values.email.trim()
    if (!emailTrimmed) {
      next.email = "Work email is required."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      next.email = "Enter a valid email address."
    }
    if (!values.jobTitle.trim()) next.jobTitle = "Job title is required."
    if (!values.startDate) next.startDate = "Start date is required."
    return next
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationErrors = validate()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    onSubmit({
      ...values,
      employeeCode: values.employeeCode.trim(),
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim() || "—",
      jobTitle: values.jobTitle.trim(),
      location: values.location.trim() || "Colombo HQ",
      manager: values.manager.trim() || "—",
      notes: values.notes.trim(),
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
        >
          {serverError}
        </div>
      ) : null}
      <FormGrid>
        <Field label="Full name" htmlFor="emp-full-name" error={errors.fullName}>
          <Input
            id="emp-full-name"
            value={values.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            aria-invalid={errors.fullName ? true : undefined}
            placeholder="e.g. Nadeesha Perera"
          />
        </Field>

        <Field
          label="Employee ID"
          htmlFor="emp-code"
          error={errors.employeeCode}
        >
          <Input
            id="emp-code"
            value={values.employeeCode}
            onChange={(e) => updateField("employeeCode", e.target.value)}
            aria-invalid={errors.employeeCode ? true : undefined}
            placeholder="EMP-0230"
          />
        </Field>

        <Field label="Work email" htmlFor="emp-email" error={errors.email}>
          <Input
            id="emp-email"
            type="email"
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            aria-invalid={errors.email ? true : undefined}
            placeholder="name@pulsehr.lk"
          />
        </Field>

        <Field label="Phone number" htmlFor="emp-phone">
          <Input
            id="emp-phone"
            type="tel"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            placeholder="+94 77 000 0000"
          />
        </Field>

        <Field label="Department" htmlFor="emp-department">
          <NativeSelect
            id="emp-department"
            value={values.department}
            onChange={(e) => updateField("department", e.target.value)}
          >
            {availableDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field
          label="System role"
          htmlFor="emp-role"
          hint={
            canManageRoles
              ? "Controls module permissions in Supabase."
              : "Only an Admin can assign or modify system roles."
          }
        >
          <NativeSelect
            id="emp-role"
            value={values.role}
            disabled={!canManageRoles}
            onChange={(e) =>
              updateField("role", e.target.value as EmployeeRole)
            }
          >
            {employeeRoles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field label="Job title" htmlFor="emp-job-title" error={errors.jobTitle}>
          <Input
            id="emp-job-title"
            value={values.jobTitle}
            onChange={(e) => updateField("jobTitle", e.target.value)}
            aria-invalid={errors.jobTitle ? true : undefined}
            placeholder="e.g. Senior Software Engineer"
          />
        </Field>

        <Field label="Employment type" htmlFor="emp-type">
          <NativeSelect
            id="emp-type"
            value={values.employmentType}
            onChange={(e) =>
              updateField("employmentType", e.target.value as EmploymentType)
            }
          >
            {employmentTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field label="Start date" htmlFor="emp-start-date" error={errors.startDate}>
          <Input
            id="emp-start-date"
            type="date"
            value={values.startDate}
            onChange={(e) => updateField("startDate", e.target.value)}
            aria-invalid={errors.startDate ? true : undefined}
          />
        </Field>

        <Field label="Work location" htmlFor="emp-location">
          <Input
            id="emp-location"
            value={values.location}
            onChange={(e) => updateField("location", e.target.value)}
            placeholder="Colombo HQ"
          />
        </Field>

        <Field
          label="Reporting manager"
          htmlFor="emp-manager"
          className="md:col-span-2"
        >
          <Input
            id="emp-manager"
            value={values.manager}
            onChange={(e) => updateField("manager", e.target.value)}
            placeholder="e.g. Sanduni Ratnayake"
          />
        </Field>

        <Field label="Notes" htmlFor="emp-notes" className="md:col-span-2">
          <Textarea
            id="emp-notes"
            rows={3}
            value={values.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            placeholder="Role responsibilities, onboarding notes, or contract details"
          />
        </Field>
      </FormGrid>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Add employee"}
        </Button>
      </div>
    </form>
  )
}

function EmployeeFormDialog({
  open,
  employee,
  suggestedCode,
  canManageRoles = true,
  allowedDepartments = [],
  isSubmitting = false,
  serverError = null,
  onClose,
  onSubmit,
}: EmployeeFormDialogProps) {
  const isEditing = employee !== null

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit ${employee.fullName}` : "Add employee"}
      description={
        isEditing
          ? "Update employee details. Attendance, leave, and payroll history remain preserved."
          : "Create a new employee record in the directory."
      }
    >
      {open ? (
        <EmployeeFormBody
          key={employee?.id ?? "new"}
          employee={employee}
          suggestedCode={suggestedCode}
          canManageRoles={canManageRoles}
          allowedDepartments={allowedDepartments}
          isSubmitting={isSubmitting}
          serverError={serverError}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </ModalDialog>
  )
}

export { EmployeeFormDialog }
