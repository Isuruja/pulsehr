"use client"

import { Button } from "@/components/ui/button"
import { ModalDialog } from "@/components/employees/employee-modal"
import type { Employee } from "@/lib/mock-employees"

interface EmployeeStatusDialogProps {
  employee: Employee | null
  isSubmitting?: boolean
  serverError?: string | null
  onClose: () => void
  onConfirm: (employee: Employee) => void | Promise<void>
}

function EmployeeStatusDialog({
  employee,
  isSubmitting = false,
  serverError = null,
  onClose,
  onConfirm,
}: EmployeeStatusDialogProps) {
  const isDeactivating = employee?.status === "Active"

  return (
    <ModalDialog
      open={employee !== null}
      onClose={onClose}
      title={isDeactivating ? "Deactivate employee?" : "Activate employee?"}
      description={
        employee
          ? `${employee.fullName} (${employee.employeeCode})`
          : undefined
      }
      maxWidthClassName="max-w-md"
    >
      {employee ? (
        <div className="flex flex-col gap-4">
          {serverError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
            >
              {serverError}
            </div>
          ) : null}

          <p className="text-sm text-muted-foreground">
            {isDeactivating
              ? "Deactivating removes active access without deleting this record. Attendance, leave, and payroll history will be preserved."
              : "Reactivating restores this employee to Active status and keeps all existing attendance, leave, and payroll history intact."}
          </p>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            {isDeactivating ? (
              <Button
                type="button"
                className="bg-danger text-white hover:bg-danger/90"
                onClick={() => onConfirm(employee)}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Deactivating..." : "Confirm deactivate"}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => onConfirm(employee)}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Activating..." : "Confirm activate"}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </ModalDialog>
  )
}

export { EmployeeStatusDialog }
