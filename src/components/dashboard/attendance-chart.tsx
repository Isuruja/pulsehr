"use client"

import { useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { DashboardAttendanceChartPoint } from "@/lib/reports/types"

function AttendanceChart({
  chartData,
}: {
  chartData: Record<"week" | "twoWeeks", DashboardAttendanceChartPoint[]>
}) {
  const [range, setRange] = useState<"week" | "twoWeeks">("week")
  const data = chartData[range]

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-navy-900">Attendance overview</CardTitle>
        <CardDescription>
          Daily present headcount compared with the prior period
        </CardDescription>
        <CardAction>
          <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
            <Button
              type="button"
              size="xs"
              variant={range === "week" ? "default" : "ghost"}
              onClick={() => setRange("week")}
            >
              This week
            </Button>
            <Button
              type="button"
              size="xs"
              variant={range === "twoWeeks" ? "default" : "ghost"}
              onClick={() => setRange("twoWeeks")}
            >
              10 days
            </Button>
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald" aria-hidden />
            Current period
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-navy-900/40" aria-hidden />
            Prior period
          </span>
        </div>
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 4, right: 4, left: -12, bottom: 0 }}
              barGap={6}
            >
              <CartesianGrid stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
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
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: "#F4F7FB" }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E8F0",
                  borderRadius: "0.625rem",
                  fontSize: "0.75rem",
                  color: "#0B1F3A",
                }}
              />
              <Bar
                dataKey="previous"
                name="Prior period"
                fill="#0B1F3A"
                fillOpacity={0.4}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey="present"
                name="Current period"
                fill="#059669"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export { AttendanceChart }
