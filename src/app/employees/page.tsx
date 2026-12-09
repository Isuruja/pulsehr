import { AppShell } from "@/components/shell/app-shell"
import { EmployeesDirectory } from "@/components/employees/employees-directory"

export default function EmployeesPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/employees">
      <EmployeesDirectory />
    </AppShell>
  )
}
