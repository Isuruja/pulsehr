import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { LeaveWorkspace } from "@/components/leave/leave-workspace"
import { requireAuth } from "@/lib/auth/server"
import { loadLeaveWorkspaceData } from "@/lib/leave/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedLeaveWorkspace() {
  const user = await requireAuth()
  const supabase = await createClient()
  const data = await loadLeaveWorkspaceData(supabase, user)

  return <LeaveWorkspace initialData={data} />
}

export default function LeavePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedLeaveWorkspace />
      </Suspense>
    </AppShell>
  )
}
