"use client"

import { useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Status } from "@/components/ui/status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { AttendanceStatus } from "@/lib/mock-attendance"
import type { DashboardAttendanceRecord } from "@/lib/reports/types"

const statusTone: Record<AttendanceStatus, "positive" | "neutral"> = {
  Present: "positive",
  Late: "neutral",
  "On Leave": "neutral",
  Absent: "neutral",
}

const filters: Array<"All" | AttendanceStatus> = [
  "All",
  "Present",
  "Late",
  "On Leave",
  "Absent",
]

function RecentAttendanceTable({
  records,
}: {
  records: DashboardAttendanceRecord[]
}) {
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"All" | AttendanceStatus>("All")

  const filtered = records.filter((row) => {
    const matchesStatus =
      statusFilter === "All" || row.status === statusFilter
    const normalized = query.trim().toLowerCase()
    const matchesQuery =
      normalized.length === 0 ||
      row.name.toLowerCase().includes(normalized) ||
      row.department.toLowerCase().includes(normalized) ||
      row.employeeCode.toLowerCase().includes(normalized)
    return matchesStatus && matchesQuery
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Recent attendance</CardTitle>
        <CardDescription>
          Latest check-in activity across departments today
        </CardDescription>
        <CardAction>
          <Link
            href="/attendance"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View all
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, ID, or department"
              aria-label="Search recent attendance"
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="xs"
                variant={statusFilter === filter ? "default" : "outline"}
                onClick={() => setStatusFilter(filter)}
              >
                {filter}
              </Button>
            ))}
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-8 text-center text-muted-foreground"
                >
                  No attendance records match your filter.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-navy-900">{row.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {row.employeeCode} · {row.role}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{row.department}</TableCell>
                  <TableCell className="font-mono text-xs">{row.checkIn}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.method}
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

export { RecentAttendanceTable }
