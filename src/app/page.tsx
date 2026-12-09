import Link from "next/link"
import { Plus } from "lucide-react"
import { AppShell } from "@/components/shell/app-shell"
import { PageHeader } from "@/components/shell/page-header"
import { buttonVariants } from "@/components/ui/button"
import { KpiCards } from "@/components/dashboard/kpi-cards"
import { AttendanceChart } from "@/components/dashboard/attendance-chart"
import { QuickActionsPanel } from "@/components/dashboard/quick-actions"
import { RecentAttendanceTable } from "@/components/dashboard/recent-attendance-table"

export default function Home() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <PageHeader
          title="Dashboard"
          description="Daily workforce attendance, exceptions, and HR quick actions."
          action={
            <Link href="/employees" className={buttonVariants()}>
              <Plus />
              Add Employee
            </Link>
          }
        />

        <KpiCards />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <AttendanceChart />
          </div>
          <div className="xl:col-span-1">
            <QuickActionsPanel />
          </div>
        </div>

        <RecentAttendanceTable />
      </div>
    </AppShell>
  )
}
