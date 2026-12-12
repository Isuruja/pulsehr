"use client"

import { Calendar, Search, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Status } from "@/components/ui/status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type {
  AttendanceEmployee,
  AttendanceRecordItem,
} from "@/lib/attendance/types"
import type { AttendanceStatus } from "@/lib/mock-attendance"

const statusTone: Record<AttendanceStatus, "positive" | "neutral" | "danger"> = {
  Present: "positive",
  Late: "neutral",
  "On Leave": "neutral",
  Absent: "danger",
}

const statusFilters: Array<"All" | AttendanceStatus> = [
  "All",
  "Present",
  "Late",
  "On Leave",
  "Absent",
]

function AttendanceTable({
  title,
  description,
  employees,
  records,
  showDateColumn = false,
  dateFilter,
  onDateFilterChange,
  allowAllDates = false,
  employeeFilter,
  onEmployeeFilterChange,
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
}: {
  title: string
  description: string
  employees: AttendanceEmployee[]
  records: AttendanceRecordItem[]
  showDateColumn?: boolean
  dateFilter: string
  onDateFilterChange: (value: string) => void
  allowAllDates?: boolean
  employeeFilter: string
  onEmployeeFilterChange: (value: string) => void
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  statusFilter: "All" | AttendanceStatus
  onStatusFilterChange: (value: "All" | AttendanceStatus) => void
  onResetFilters: () => void
}) {
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    employeeFilter !== "All" ||
    statusFilter !== "All" ||
    (allowAllDates && dateFilter !== "")

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-navy-900">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {records.length} {records.length === 1 ? "record" : "records"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search name, ID, or department"
              aria-label="Search attendance records"
              className="pl-8"
            />
          </div>

          <div className="md:col-span-4">
            <NativeSelect
              aria-label="Filter by employee"
              value={employeeFilter}
              onChange={(e) => onEmployeeFilterChange(e.target.value)}
            >
              <option value="All">All employees</option>
              {employees.map((emp) => (
                <option key={emp.employeeCode} value={emp.employeeCode}>
                  {emp.employeeCode} — {emp.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex items-center gap-2 md:col-span-4">
            <div className="relative flex-1">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="date"
                aria-label="Filter by date"
                value={dateFilter}
                onChange={(e) => onDateFilterChange(e.target.value)}
                className="pl-8"
              />
            </div>
            {allowAllDates && dateFilter !== "" ? (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => onDateFilterChange("")}
              >
                All dates
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {statusFilters.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="xs"
                variant={statusFilter === filter ? "default" : "outline"}
                onClick={() => onStatusFilterChange(filter)}
              >
                {filter}
              </Button>
            ))}
          </div>

          {hasActiveFilters ? (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={onResetFilters}
            >
              <X className="size-3.5" />
              Reset filters
            </Button>
          ) : null}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              {showDateColumn ? <TableHead>Date</TableHead> : null}
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Check-out</TableHead>
              <TableHead>Work Hours</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={showDateColumn ? 8 : 7}
                  className="py-10 text-center text-muted-foreground"
                >
                  No attendance records match the current date or employee
                  filters.
                </TableCell>
              </TableRow>
            ) : (
              records.map((row) => (
                <TableRow key={row.id}>
                  {showDateColumn ? (
                    <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {row.date}
                    </TableCell>
                  ) : null}
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-navy-900">
                        {row.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {row.employeeCode} · {row.role}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.department}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium text-navy-900">
                    {row.checkIn}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-navy-900">
                    {row.checkOut}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {row.workHours}
                  </TableCell>
                  <TableCell>
                    {row.method === "—" ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <Badge variant="outline">{row.method}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Status tone={statusTone[row.status]}>{row.status}</Status>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export { AttendanceTable }
