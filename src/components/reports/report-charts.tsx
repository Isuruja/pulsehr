"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type {
  DepartmentHeadcountPoint,
  MonthlyStatRecord,
  ReportCategory,
} from "@/lib/reports/types"
import { formatLkrCompact } from "@/lib/mock-payroll"

interface ChartLegendProps {
  primaryLabel: string
  comparisonLabel: string
}

function ChartLegend({ primaryLabel, comparisonLabel }: ChartLegendProps) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-emerald" aria-hidden />
        {primaryLabel}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-navy-900/40" aria-hidden />
        {comparisonLabel}
      </span>
    </div>
  )
}

const tooltipStyle = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E2E8F0",
  borderRadius: "0.625rem",
  fontSize: "0.75rem",
  color: "#0B1F3A",
}

interface ReportCategoryChartProps {
  category: ReportCategory
  monthlyData: MonthlyStatRecord[]
  departmentHeadcount: DepartmentHeadcountPoint[]
  selectedDepartment: string
}

/**
 * Renders the Recharts visualization tailored to the active report category
 * while strictly adhering to the PulseHR emerald + navy-900/40 palette.
 */
export function ReportCategoryChart({
  category,
  monthlyData,
  departmentHeadcount,
  selectedDepartment,
}: ReportCategoryChartProps) {
  const scopeNote =
    selectedDepartment === "All"
      ? "All departments"
      : `${selectedDepartment} department`

  if (category === "attendance") {
    const chartData = monthlyData.map((m) => ({
      month: m.shortMonth,
      current: m.attendanceRate,
      prior: m.priorAttendanceRate,
    }))

    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-navy-900">
            Monthly attendance rate
          </CardTitle>
          <CardDescription>
            Present rate (%) excluding Sri Lankan statutory holidays · {scopeNote}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartLegend
            primaryLabel="Current period (%)"
            comparisonLabel="Prior period (%)"
          />
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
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
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value}%`, undefined]}
                />
                <Line
                  type="monotone"
                  dataKey="prior"
                  name="Prior period"
                  stroke="#0B1F3A"
                  strokeOpacity={0.4}
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#0B1F3A", fillOpacity: 0.4 }}
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  name="Current period"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#059669" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (category === "employees") {
    const data =
      selectedDepartment === "All"
        ? departmentHeadcount
        : departmentHeadcount.filter(
            (d) =>
              d.department === selectedDepartment ||
              (selectedDepartment === "People Operations" &&
                d.department === "People Ops")
          )

    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-navy-900">
            Headcount by department
          </CardTitle>
          <CardDescription>
            Active staff compared with the prior quarter · {scopeNote}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartLegend
            primaryLabel="Current headcount"
            comparisonLabel="Prior quarter"
          />
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 4, right: 8, left: -12, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="department"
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
                />
                <Tooltip
                  cursor={{ fill: "#F4F7FB" }}
                  contentStyle={tooltipStyle}
                />
                <Bar
                  dataKey="prior"
                  name="Prior quarter"
                  fill="#0B1F3A"
                  fillOpacity={0.4}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="current"
                  name="Current headcount"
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

  if (category === "leave") {
    const chartData = monthlyData.map((m) => ({
      month: m.shortMonth,
      current: m.leaveDaysTaken,
      prior: m.priorLeaveDaysTaken,
    }))

    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-navy-900">
            Monthly leave utilization
          </CardTitle>
          <CardDescription>
            Approved leave days (Sri Lankan holidays excluded) vs prior year ·{" "}
            {scopeNote}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartLegend
            primaryLabel="Leave days taken"
            comparisonLabel="Prior year"
          />
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 4, right: 8, left: -12, bottom: 0 }}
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
                />
                <Tooltip
                  cursor={{ fill: "#F4F7FB" }}
                  contentStyle={tooltipStyle}
                />
                <Bar
                  dataKey="prior"
                  name="Prior year"
                  fill="#0B1F3A"
                  fillOpacity={0.4}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="current"
                  name="Leave days taken"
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

  const payrollData = monthlyData.map((m) => ({
    month: m.shortMonth,
    net: m.totalNetPayroll,
    gross: m.totalGrossPayroll,
  }))

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-navy-900">
          Monthly payroll disbursement
        </CardTitle>
        <CardDescription>
          Net salary paid compared with gross payroll (LKR) · {scopeNote}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartLegend primaryLabel="Net payroll" comparisonLabel="Gross payroll" />
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={payrollData}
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
                tickFormatter={(v) => formatLkrCompact(Number(v)).replace("LKR ", "")}
              />
              <Tooltip
                cursor={{ fill: "#F4F7FB" }}
                contentStyle={tooltipStyle}
                formatter={(value) => [formatLkrCompact(Number(value)), undefined]}
              />
              <Bar
                dataKey="gross"
                name="Gross payroll"
                fill="#0B1F3A"
                fillOpacity={0.4}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey="net"
                name="Net payroll"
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
