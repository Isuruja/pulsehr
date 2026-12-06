import { AppShell } from "@/components/shell/app-shell"
import { AttendanceWorkspace } from "@/components/attendance/attendance-workspace"

export default function AttendancePage() {
  return (
    <AppShell>
      <AttendanceWorkspace />
    </AppShell>
  )
}
