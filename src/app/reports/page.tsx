import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { ReportsWorkspace } from "@/components/reports/reports-workspace"
import { requireRoleAccess } from "@/lib/auth/server"
import { loadReportsWorkspaceData } from "@/lib/reports/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedReportsWorkspace() {
  const user = await requireRoleAccess(["Admin", "HR Manager"], "/reports")
  const supabase = await createClient()
  const data = await loadReportsWorkspaceData(supabase, user)

  return <ReportsWorkspace initialData={data} />
}

export default function ReportsPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/reports">
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-7xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedReportsWorkspace />
      </Suspense>
    </AppShell>
  )
}
