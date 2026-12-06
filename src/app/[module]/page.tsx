import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { AppShell } from "@/components/shell/app-shell"
import { PageHeader } from "@/components/shell/page-header"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const moduleMeta: Record<
  string,
  { title: string; description: string; summary: string }
> = {
  employees: {
    title: "Employees",
    description: "Employee directory, roles, and deactivation-safe records.",
    summary:
      "Employee creation, editing, and history preservation will be connected in the upcoming module step.",
  },
  attendance: {
    title: "Attendance",
    description: "Daily check-in logs, face verification, and PIN fallback.",
    summary:
      "Attendance review and consent-first check-in workflows will be connected in the upcoming module step.",
  },
  holidays: {
    title: "Holidays",
    description: "Sri Lankan public holidays, Poya days, and company calendars.",
    summary:
      "Holiday management and automatic absence exclusion will be connected in the upcoming module step.",
  },
  leave: {
    title: "Leave",
    description: "Leave balances, requests, and approval workflows.",
    summary:
      "Leave requests and approval rules will be connected in the upcoming module step.",
  },
  payroll: {
    title: "Payroll",
    description: "Salary runs, deductions, and historical pay records.",
    summary:
      "Payroll processing and history retention will be connected in the upcoming module step.",
  },
  reports: {
    title: "Reports",
    description: "Attendance trends, leave summaries, and workforce exports.",
    summary:
      "Workforce analytics and exportable reports will be connected in the upcoming module step.",
  },
  settings: {
    title: "Settings",
    description: "Organization preferences, permissions, and check-in rules.",
    summary:
      "Role permissions and organization settings will be connected after Supabase Auth is configured.",
  },
}

export function generateStaticParams() {
  return Object.keys(moduleMeta).map((module) => ({ module }))
}

export default async function ModulePlaceholderPage({
  params,
}: {
  params: Promise<{ module: string }>
}) {
  const { module } = await params
  const info = moduleMeta[module]

  if (!info) {
    notFound()
  }

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <PageHeader
          title={info.title}
          description={info.description}
          action={
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft />
              Back to Dashboard
            </Link>
          }
        />

        <Card>
          <CardHeader>
            <CardTitle className="text-navy-900">Module not connected yet</CardTitle>
            <CardDescription>{info.summary}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Currently previewing the PulseHR main dashboard UI with mock data.
              Database and authentication integrations are intentionally deferred.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
