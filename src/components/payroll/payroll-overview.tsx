"use client"

import {
  Banknote,
  CalendarDays,
  CircleDollarSign,
  MinusCircle,
  TrendingUp,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "cn"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Status } from "@/components/ui/status"
import {
  formatLkr,
  formatLkrCompact,
  type PayrollRunStatus,
  type PayrollRunSummary,
} from "@/lib/mock-payroll"

function runStatusTone(status: PayrollRunStatus) {
  if (status === "Paid") return "positive"
  if (status === "Approved") return "positive"
  return "neutral"
}

interface PayrollOverviewProps {
  activeRun: PayrollRunSummary
  runs: PayrollRunSummary[]
}

export function PayrollOverview({ activeRun, runs }: PayrollOverviewProps) {
  const chartData = [...runs]
    .reverse()
    .map((run) => ({
      month: run.shortMonth,
      gross: run.totalGross,
      net: run.totalNet,
    }))

  const kpis = [
    {
      id: "net-payroll",
      label: "Total Net Payroll",
      value: formatLkr(activeRun.totalNet),
      detail: `${activeRun.headcount} employees · Pay date ${activeRun.payDate}`,
      tone: "positive" as const,
      icon: Banknote,
    },
    {
      id: "gross-payroll",
      label: "Gross Payroll",
      value: formatLkr(activeRun.totalGross),
      detail: `Basic ${formatLkrCompact(activeRun.totalBasic)}`,
      tone: "neutral" as const,
      icon: CircleDollarSign,
    },
    {
      id: "allowances-adjustments",
      label: "Allowances & Attendance Adj.",
      value: formatLkr(activeRun.totalAllowances),
      detail: `Attendance adj. ${formatLkr(activeRun.totalAttendanceAdjustments)}`,
      tone: "neutral" as const,
      icon: TrendingUp,
    },
    {
      id: "deductions",
      label: "Total Deductions",
      value: formatLkr(activeRun.totalDeductions),
      detail: "EPF (8%), APIT & welfare",
      tone: "neutral" as const,
      icon: MinusCircle,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          const isPositive = kpi.tone === "positive"
          return (
            <Card key={kpi.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div className="min-w-0">
                  <CardDescription className="text-sm font-medium text-muted-foreground">
                    {kpi.label}
                  </CardDescription>
                  <CardTitle
                    className={cn(
                      "mt-1 text-2xl font-semibold tracking-tight",
                      isPositive ? "text-emerald" : "text-navy-900"
                    )}
                  >
                    {kpi.value}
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
              <CardContent className="pt-0">
                <p className="text-xs text-muted-foreground">{kpi.detail}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-navy-900">
              Monthly payroll trend
            </CardTitle>
            <CardDescription>
              Gross vs. net payroll disbursements over the last 6 months (mock
              figures)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-emerald" aria-hidden />
                Gross payroll
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-sm bg-navy-900/40"
                  aria-hidden
                />
                Net payroll
              </span>
            </div>
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 4, right: 8, left: 4, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    stroke="#5C6B7A"
                    tick={{ fill: "#5C6B7A", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#5C6B7A"
                    tick={{ fill: "#5C6B7A", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) =>
                      `${(v / 1_000_000).toFixed(1)}M`
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "#F4F7FB" }}
                    formatter={(value) => formatLkr(Number(value ?? 0))}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E2E8F0",
                      borderRadius: "0.5rem",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="gross"
                    name="Gross payroll"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="net"
                    name="Net payroll"
                    fill="#0B1F3A66"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-navy-900">
                  {activeRun.monthLabel}
                </CardTitle>
                <CardDescription className="mt-0.5">
                  {activeRun.periodRange}
                </CardDescription>
              </div>
              <Status tone={runStatusTone(activeRun.status)}>
                {activeRun.status}
              </Status>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-muted-foreground">Pay date</span>
              <span className="font-medium text-navy-900">
                {activeRun.payDate}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-muted-foreground">Working days</span>
              <span className="font-medium text-navy-900">
                {activeRun.workingDays} days
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-muted-foreground">
                SL holidays excluded
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald">
                <CalendarDays className="size-3.5" aria-hidden />
                {activeRun.holidayCount}{" "}
                {activeRun.holidayCount === 1 ? "day" : "days"}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-muted-foreground">Basic salary pool</span>
              <span className="font-medium text-navy-900">
                {formatLkr(activeRun.totalBasic)}
              </span>
            </div>
            <div className="rounded-lg border border-line bg-canvas p-3 text-xs text-muted-foreground">
              {activeRun.notes}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
