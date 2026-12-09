import { AppShell } from "@/components/shell/app-shell"
import { ReportsWorkspace } from "@/components/reports/reports-workspace"

export default function ReportsPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/reports">
      <ReportsWorkspace />
    </AppShell>
  )
}
