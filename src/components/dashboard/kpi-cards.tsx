import { Clock, UserCheck, Users, UserX } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { DashboardKpiMetric } from "@/lib/reports/types"
import { cn } from "cn"

const iconMap = {
  "total-employees": Users,
  "present-today": UserCheck,
  "absent-today": UserX,
  "late-arrivals": Clock,
} as const

function KpiCards({ metrics }: { metrics: DashboardKpiMetric[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = iconMap[metric.id]
        const isPositive = metric.tone === "positive"
        return (
          <Card key={metric.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <div className="min-w-0">
                <CardDescription className="text-sm font-medium text-muted-foreground">
                  {metric.label}
                </CardDescription>
                <CardTitle
                  className={cn(
                    "mt-1 text-3xl font-semibold tracking-tight",
                    isPositive ? "text-emerald" : "text-navy-900"
                  )}
                >
                  {metric.value}
                </CardTitle>
              </div>
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas",
                  isPositive ? "text-emerald" : "text-navy-900"
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
            </CardHeader>
            <CardContent className="flex flex-col gap-0.5 pt-0">
              <span
                className={cn(
                  "text-xs font-medium",
                  isPositive ? "text-emerald" : "text-navy-900"
                )}
              >
                {metric.delta}
              </span>
              <span className="text-xs text-muted-foreground">{metric.detail}</span>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export { KpiCards }
