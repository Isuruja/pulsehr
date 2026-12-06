"use client"

import { Button } from "@/components/ui/button"
import { ModalDialog } from "@/components/employees/employee-modal"
import type { Employee } from "@/lib/mock-employees"

interface EmployeeStatusDialogProps {
  employee: Employee | null
  onClose: () => void
  onConfirm: (employee: Employee) => void
}

function EmployeeStatusDialog({
  employee,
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
          <p className="text-sm text-muted-foreground">
            {isDeactivating
              ? "Deactivating removes active access without deleting this record. Attendance, leave, and payroll history will be preserved."
              : "Reactivating restores this employee to Active status and keeps all existing attendance, leave, and payroll history intact."}
          </p>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {isDeactivating ? (
              <Button
                type="button"
                className="bg-danger text-white hover:bg-danger/90"
                onClick={() => onConfirm(employee)}
              >
                Confirm deactivate
              </Button>
            ) : (
              <Button type="button" onClick={() => onConfirm(employee)}>
                Confirm activate
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </ModalDialog>
  )
}

export { EmployeeStatusDialog }
