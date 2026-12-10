import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { SettingsWorkspace } from "@/components/settings/settings-workspace"
import { requireAuth } from "@/lib/auth/server"

async function AuthorizedSettingsWorkspace() {
  const user = await requireAuth()
  return <SettingsWorkspace user={user} />
}

export default function SettingsPage() {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <AuthorizedSettingsWorkspace />
      </Suspense>
    </AppShell>
  )
}
