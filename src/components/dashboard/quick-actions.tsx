import Link from "next/link"
import {
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  FileBarChart2,
  UserPlus,
} from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import type { DashboardHolidayItem } from "@/lib/reports/types"
import { cn } from "cn"

interface QuickActionsPanelProps {
  pendingLeaveCount: number
  upcomingHolidays: DashboardHolidayItem[]
  canAddEmployee: boolean
  canRecordCheckIn: boolean
  canReviewLeave: boolean
  canExportReport: boolean
}

function QuickActionsPanel({
  pendingLeaveCount,
  upcomingHolidays,
  canAddEmployee,
  canRecordCheckIn,
  canReviewLeave,
  canExportReport,
}: QuickActionsPanelProps) {
  const actions = [
    canRecordCheckIn
      ? {
          href: "/attendance",
          label: "Record check-in",
          description: "Face or PIN verification",
          icon: CalendarCheck,
          primary: true,
        }
      : null,
    canAddEmployee
      ? {
          href: "/employees",
          label: "Add employee",
          description: "Create profile and role",
          icon: UserPlus,
          primary: false,
        }
      : null,
    canReviewLeave
      ? {
          href: "/leave",
          label: "Review leave",
          description:
            pendingLeaveCount === 1
              ? "1 request pending"
              : `${pendingLeaveCount} requests pending`,
          icon: CalendarOff,
          primary: false,
        }
      : null,
    canExportReport
      ? {
          href: "/reports",
          label: "Export report",
          description: "Monthly attendance summary",
          icon: FileBarChart2,
          primary: false,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-navy-900">Quick actions</CardTitle>
          <CardDescription>Common daily HR workflows</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.label}
                href={action.href}
                className={cn(
                  buttonVariants({
                    variant: action.primary ? "default" : "outline",
                  }),
                  "h-auto w-full justify-start gap-3 px-3 py-2.5 text-left"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium leading-tight">
                    {action.label}
                  </span>
                  <span
                    className={cn(
                      "text-xs font-normal leading-tight",
                      action.primary
                        ? "text-primary-foreground/85"
                        : "text-muted-foreground"
                    )}
                  >
                    {action.description}
                  </span>
                </span>
              </Link>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-navy-900">
            <CalendarDays className="size-4 text-emerald" aria-hidden />
            Upcoming holidays
          </CardTitle>
          <CardDescription>
            Excluded from absence calculations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {upcomingHolidays.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No upcoming active holidays scheduled.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {upcomingHolidays.map((holiday) => (
                <li
                  key={holiday.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900">
                      {holiday.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{holiday.date}</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {holiday.type}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export { QuickActionsPanel }
