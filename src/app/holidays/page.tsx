import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { HolidayWorkspace } from "@/components/holidays/holiday-workspace"
import { hasCapability } from "@/lib/auth/permissions"
import { requireAuth } from "@/lib/auth/server"
import { getColomboTodayIso, loadHolidays } from "@/lib/holidays/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedHolidayWorkspace() {
  const user = await requireAuth()
  const supabase = await createClient()
  const { holidays, error } = await loadHolidays(supabase)
  const todayIso = getColomboTodayIso()

  return (
    <HolidayWorkspace
      initialHolidays={holidays}
      todayIso={todayIso}
      canManageHolidays={hasCapability(user, "holidays:write")}
      initialError={error}
    />
  )
}

export default function HolidaysPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedHolidayWorkspace />
      </Suspense>
    </AppShell>
  )
}
