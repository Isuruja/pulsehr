import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { AppShell } from "@/components/shell/app-shell"
import { PageHeader } from "@/components/shell/page-header"
import { buttonVariants } from "@/components/ui/button"
import { KpiCards } from "@/components/dashboard/kpi-cards"
import { AttendanceChart } from "@/components/dashboard/attendance-chart"
import { QuickActionsPanel } from "@/components/dashboard/quick-actions"
import { RecentAttendanceTable } from "@/components/dashboard/recent-attendance-table"
import { requireRoleAccess } from "@/lib/auth/server"
import { loadDashboardData } from "@/lib/reports/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedDashboardContent() {
  const user = await requireRoleAccess(["Admin", "HR Manager"], "/")
  const supabase = await createClient()
  const data = await loadDashboardData(supabase, user)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={`Daily workforce attendance, exceptions, and HR quick actions · ${data.scopeLabel}`}
        action={
          data.canAddEmployee ? (
            <Link href="/employees" className={buttonVariants()}>
              <Plus />
              Add Employee
            </Link>
          ) : null
        }
      />

      {data.error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {data.error}
        </div>
      ) : null}

      <KpiCards metrics={data.kpis} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <AttendanceChart chartData={data.attendanceChart} />
        </div>
        <div className="xl:col-span-1">
          <QuickActionsPanel
            pendingLeaveCount={data.pendingLeaveCount}
            upcomingHolidays={data.upcomingHolidays}
            canAddEmployee={data.canAddEmployee}
            canRecordCheckIn={data.canRecordCheckIn}
            canReviewLeave={data.canReviewLeave}
            canExportReport={data.canExportReport}
          />
        </div>
      </div>

      <RecentAttendanceTable records={data.recentAttendance} />
    </div>
  )
}

export default function Home() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/">
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedDashboardContent />
      </Suspense>
    </AppShell>
  )
}
