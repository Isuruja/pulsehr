import { AppShell } from "@/components/shell/app-shell"
import { PayrollWorkspace } from "@/components/payroll/payroll-workspace"

export default function PayrollPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/payroll">
      <PayrollWorkspace />
    </AppShell>
  )
}
