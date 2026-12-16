import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { PayrollWorkspace } from "@/components/payroll/payroll-workspace"
import { requireRoleAccess } from "@/lib/auth/server"
import { loadPayrollWorkspaceData } from "@/lib/payroll/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedPayrollWorkspace() {
  const user = await requireRoleAccess(["Admin", "HR Manager"], "/payroll")
  const supabase = await createClient()
  const data = await loadPayrollWorkspaceData(supabase, user)

  return <PayrollWorkspace initialData={data} />
}

export default function PayrollPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/payroll">
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedPayrollWorkspace />
      </Suspense>
    </AppShell>
  )
}
