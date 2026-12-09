import { Suspense } from "react"
import type { AppRole } from "@/lib/auth/roles"
import { requireAuth, requireRoleAccess } from "@/lib/auth/server"
import { AppShellClient } from "@/components/shell/app-shell-client"

async function AppShellAuthorized({
  children,
  allowedRoles,
  pathname,
}: {
  children: React.ReactNode
  allowedRoles?: readonly AppRole[]
  pathname?: string
}) {
  const user = allowedRoles
    ? await requireRoleAccess(allowedRoles, pathname)
    : await requireAuth()

  return <AppShellClient user={user}>{children}</AppShellClient>
}

function AppShellSkeleton() {
  return (
    <div className="flex min-h-svh bg-canvas">
      <aside className="hidden h-svh w-64 shrink-0 bg-navy-950 md:flex" />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="h-14 border-b border-sidebar-border bg-navy-950" />
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto h-32 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        </main>
      </div>
    </div>
  )
}

function AppShell({
  children,
  allowedRoles,
  pathname,
}: {
  children: React.ReactNode
  allowedRoles?: readonly AppRole[]
  pathname?: string
}) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AppShellAuthorized allowedRoles={allowedRoles} pathname={pathname}>
        {children}
      </AppShellAuthorized>
    </Suspense>
  )
}

export { AppShell }
