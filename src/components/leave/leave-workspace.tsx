"use client"

import { useMemo, useState } from "react"
import {
  Check,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"
import { cn } from "cn"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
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
import { LeaveBalanceCards } from "@/components/leave/leave-balance-cards"
import { LeaveDecisionDialog } from "@/components/leave/leave-decision-dialog"
import {
  LeaveRequestDialog,
  type LeaveRequestFormValues,
} from "@/components/leave/leave-request-dialog"
import {
  departments,
  employeeRoles,
  type Department,
  type EmployeeRole,
} from "@/lib/mock-employees"
import {
  initialEmployeeLeaveProfiles,
  initialLeaveRequests,
  leaveTypes,
  rolePersonas,
  type EmployeeLeaveProfile,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from "@/lib/mock-leave"

const TODAY_ISO = "2026-12-06"

function formatDateRange(startDate: string, endDate: string) {
  const formatOne = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }
  return startDate === endDate
    ? formatOne(startDate)
    : `${formatOne(startDate)} – ${formatOne(endDate)}`
}

function statusTone(status: LeaveStatus) {
  if (status === "Approved") return "positive"
  if (status === "Rejected") return "danger"
  return "neutral"
}

export function LeaveWorkspace() {
  const [activeRole, setActiveRole] = useState<EmployeeRole>("HR Manager")
  const [requests, setRequests] = useState<LeaveRequest[]>(initialLeaveRequests)
  const [profiles, setProfiles] = useState<EmployeeLeaveProfile[]>(
    initialEmployeeLeaveProfiles
  )

  const [requestDialogOpen, setRequestDialogOpen] = useState(false)
  const [decisionTarget, setDecisionTarget] = useState<{
    request: LeaveRequest
    decision: "Approved" | "Rejected"
  } | null>(null)

  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<LeaveType | "All">("All")
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | "All">("All")
  const [departmentFilter, setDepartmentFilter] = useState<Department | "All">(
    "All"
  )

  const persona = rolePersonas[activeRole]
  const isManagerial = activeRole === "Admin" || activeRole === "HR Manager"

  const activeProfile = useMemo(() => {
    return (
      profiles.find((p) => p.employeeId === persona.employeeId) ?? profiles[0]
    )
  }, [profiles, persona.employeeId])

  const canAccessEmployee = (employeeId: string, department: Department) => {
    if (activeRole === "Admin") return true
    if (activeRole === "HR Manager") {
      if (employeeId === persona.employeeId) return true
      return (
        persona.assignedDepartments === "ALL" ||
        persona.assignedDepartments.includes(department)
      )
    }
    return employeeId === persona.employeeId
  }

  const visibleRequests = useMemo(() => {
    return requests.filter((req) =>
      canAccessEmployee(req.employeeId, req.department)
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests, activeRole, persona.employeeId])

  const pendingRequests = useMemo(() => {
    return visibleRequests
      .filter((req) => req.status === "Pending")
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
  }, [visibleRequests])

  const historyRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return visibleRequests
      .filter((req) => {
        if (typeFilter !== "All" && req.leaveType !== typeFilter) return false
        if (statusFilter !== "All" && req.status !== statusFilter) return false
        if (
          isManagerial &&
          departmentFilter !== "All" &&
          req.department !== departmentFilter
        ) {
          return false
        }
        if (
          query &&
          !req.employeeName.toLowerCase().includes(query) &&
          !req.employeeCode.toLowerCase().includes(query) &&
          !req.leaveType.toLowerCase().includes(query) &&
          !req.reason.toLowerCase().includes(query)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  }, [
    visibleRequests,
    searchQuery,
    typeFilter,
    statusFilter,
    isManagerial,
    departmentFilter,
  ])

  const visibleTeamProfiles = useMemo(() => {
    if (!isManagerial) return []
    return profiles.filter((p) =>
      canAccessEmployee(p.employeeId, p.department)
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, isManagerial, activeRole])

  const availableDepartments = useMemo(() => {
    if (activeRole === "Admin") return departments
    if (
      activeRole === "HR Manager" &&
      persona.assignedDepartments !== "ALL"
    ) {
      return persona.assignedDepartments
    }
    return []
  }, [activeRole, persona.assignedDepartments])

  const handleSubmitRequest = (values: LeaveRequestFormValues) => {
    const newRequest: LeaveRequest = {
      id: `lv-${Date.now()}`,
      employeeId: activeProfile.employeeId,
      employeeCode: activeProfile.employeeCode,
      employeeName: activeProfile.employeeName,
      department: activeProfile.department,
      jobTitle: activeProfile.jobTitle,
      leaveType: values.leaveType,
      startDate: values.startDate,
      endDate: values.endDate,
      daysCount: values.daysCount,
      excludedHolidays: values.excludedHolidays,
      reason: values.reason,
      status: "Pending",
      submittedAt: TODAY_ISO,
    }

    setRequests((prev) => [newRequest, ...prev])

    if (values.leaveType !== "No-Pay Leave") {
      setProfiles((prev) =>
        prev.map((profile) => {
          if (profile.employeeId !== activeProfile.employeeId) return profile
          return {
            ...profile,
            balances: profile.balances.map((b) =>
              b.type === values.leaveType
                ? { ...b, pending: b.pending + values.daysCount }
                : b
            ),
          }
        })
      )
    }
  }

  const handleDecisionConfirm = (
    requestId: string,
    decision: "Approved" | "Rejected",
    note: string
  ) => {
    const target = requests.find((r) => r.id === requestId)
    if (!target || target.status !== "Pending") return

    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status: decision,
              reviewedBy: persona.name,
              reviewedAt: TODAY_ISO,
              reviewNote: note || undefined,
            }
          : req
      )
    )

    setProfiles((prev) =>
      prev.map((profile) => {
        if (profile.employeeId !== target.employeeId) return profile

        if (target.leaveType === "No-Pay Leave") {
          return decision === "Approved"
            ? {
                ...profile,
                noPayDaysUsed: profile.noPayDaysUsed + target.daysCount,
              }
            : profile
        }

        return {
          ...profile,
          balances: profile.balances.map((b) => {
            if (b.type !== target.leaveType) return b
            const nextPending = Math.max(0, b.pending - target.daysCount)
            const nextUsed =
              decision === "Approved" ? b.used + target.daysCount : b.used
            return {
              ...b,
              pending: nextPending,
              used: nextUsed,
            }
          }),
        }
      })
    )
  }

  const handleCancelOwnRequest = (requestId: string) => {
    const target = requests.find((r) => r.id === requestId)
    if (!target || target.status !== "Pending") return

    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status: "Cancelled" } : req
      )
    )

    if (target.leaveType !== "No-Pay Leave") {
      setProfiles((prev) =>
        prev.map((profile) => {
          if (profile.employeeId !== target.employeeId) return profile
          return {
            ...profile,
            balances: profile.balances.map((b) =>
              b.type === target.leaveType
                ? { ...b, pending: Math.max(0, b.pending - target.daysCount) }
                : b
            ),
          }
        })
      )
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Leave Management"
        description={
          activeRole === "Employee"
            ? "View your leave balances, submit new requests, and track your leave history."
            : "Review pending leave requests, manage approvals within your role scope, and monitor leave balances."
        }
        action={
          <Button onClick={() => setRequestDialogOpen(true)}>
            <Plus aria-hidden />
            Request Leave
          </Button>
        }
      />

      {/* Role preview switcher (mock auth mode) */}
      <Card>
        <CardContent className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 sm:items-center">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-emerald sm:mt-0"
              aria-hidden
            />
            <div className="min-w-0 text-sm">
              <span className="font-medium text-navy-900">{persona.name}</span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              <span className="text-muted-foreground">{persona.jobTitle}</span>
              <p className="text-xs text-muted-foreground">
                {persona.scopeLabel}
              </p>
            </div>
          </div>

          <div
            className="inline-flex shrink-0 items-center rounded-lg border border-line bg-canvas p-1"
            role="group"
            aria-label="Preview role"
          >
            {employeeRoles.map((role) => {
              const selected = activeRole === role
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setActiveRole(role)
                    setDepartmentFilter("All")
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald",
                    selected
                      ? "bg-navy-950 text-white"
                      : "text-muted-foreground hover:text-navy-900"
                  )}
                >
                  {role}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Leave balance display */}
      <section aria-labelledby="leave-balances-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <SectionLabel id="leave-balances-heading">
            {activeRole === "Employee"
              ? "Your leave balances"
              : `Your leave balances (${persona.name})`}
          </SectionLabel>
          <span className="text-xs text-muted-foreground">
            2026 entitlement · Sri Lankan holidays excluded
          </span>
        </div>
        <LeaveBalanceCards profile={activeProfile} />
      </section>

      {/* Pending requests */}
      <section aria-labelledby="pending-requests-heading" className="flex flex-col gap-3">
        <Card>
          <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle id="pending-requests-heading" className="text-navy-900">
                {isManagerial ? "Pending approvals" : "Your pending requests"}
              </CardTitle>
              <CardDescription>
                {isManagerial
                  ? activeRole === "Admin"
                    ? "All organization leave requests awaiting decision."
                    : "Leave requests from your assigned departments awaiting decision."
                  : "Requests waiting for HR Manager review. You can withdraw a pending request before it is reviewed."}
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {pendingRequests.length} pending
            </Badge>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line bg-canvas px-4 py-8 text-center text-sm text-muted-foreground">
                No pending leave requests right now.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {pendingRequests.map((req) => {
                  const isOwnRequest = req.employeeId === persona.employeeId
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-navy-900">
                            {req.employeeName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {req.employeeCode} · {req.department}
                          </span>
                          <Badge variant="outline">{req.leaveType}</Badge>
                          <Badge variant="secondary">
                            {req.daysCount}{" "}
                            {req.daysCount === 1 ? "day" : "days"}
                          </Badge>
                        </div>
                        <p className="text-xs font-medium text-navy-900">
                          {formatDateRange(req.startDate, req.endDate)}
                          {req.excludedHolidays.length > 0
                            ? ` · Excludes ${req.excludedHolidays.join(", ")}`
                            : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {req.reason}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isManagerial && !isOwnRequest ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() =>
                                setDecisionTarget({
                                  request: req,
                                  decision: "Approved",
                                })
                              }
                            >
                              <Check aria-hidden />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                setDecisionTarget({
                                  request: req,
                                  decision: "Rejected",
                                })
                              }
                            >
                              <X aria-hidden />
                              Reject
                            </Button>
                          </>
                        ) : isManagerial && isOwnRequest ? (
                          <>
                            {activeRole === "Admin" ? (
                              <Button
                                size="sm"
                                onClick={() =>
                                  setDecisionTarget({
                                    request: req,
                                    decision: "Approved",
                                  })
                                }
                              >
                                <Check aria-hidden />
                                Approve
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleCancelOwnRequest(req.id)}
                            >
                              Withdraw
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleCancelOwnRequest(req.id)}
                          >
                            Cancel request
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Employee leave history */}
      <section aria-labelledby="leave-history-heading" className="flex flex-col gap-3">
        <Card>
          <CardHeader className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle id="leave-history-heading" className="text-navy-900">
                  {isManagerial ? "Employee leave history" : "Your leave history"}
                </CardTitle>
                <CardDescription>
                  {isManagerial
                    ? "Completed, pending, and declined leave records within your scope."
                    : "Complete record of your past and current leave requests."}
                </CardDescription>
              </div>
              <span className="text-xs text-muted-foreground">
                Showing {historyRequests.length}{" "}
                {historyRequests.length === 1 ? "record" : "records"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isManagerial
                      ? "Search employee, type, or reason..."
                      : "Search type or reason..."
                  }
                  aria-label="Search leave history"
                  className="pl-8"
                />
              </div>

              <NativeSelect
                aria-label="Filter by leave type"
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as LeaveType | "All")
                }
              >
                <option value="All">All leave types</option>
                {leaveTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </NativeSelect>

              <NativeSelect
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as LeaveStatus | "All")
                }
              >
                <option value="All">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </NativeSelect>

              {isManagerial ? (
                <NativeSelect
                  aria-label="Filter by department"
                  value={departmentFilter}
                  onChange={(e) =>
                    setDepartmentFilter(e.target.value as Department | "All")
                  }
                >
                  <option value="All">All accessible departments</option>
                  {availableDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </NativeSelect>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="px-0 pb-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {isManagerial ? <TableHead>Employee</TableHead> : null}
                  <TableHead>Leave Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reviewer / Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyRequests.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={isManagerial ? 6 : 5}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      No leave records match the current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  historyRequests.map((req) => (
                    <TableRow key={req.id}>
                      {isManagerial ? (
                        <TableCell>
                          <div className="font-medium text-navy-900">
                            {req.employeeName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {req.employeeCode} · {req.department}
                          </div>
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <div className="font-medium text-navy-900">
                          {req.leaveType}
                        </div>
                        <div className="max-w-xs truncate text-xs text-muted-foreground">
                          {req.reason}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div>{formatDateRange(req.startDate, req.endDate)}</div>
                        {req.excludedHolidays.length > 0 ? (
                          <div className="text-xs text-muted-foreground">
                            Excludes {req.excludedHolidays.join(", ")}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-medium text-navy-900">
                        {req.daysCount} {req.daysCount === 1 ? "day" : "days"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Status tone={statusTone(req.status)}>
                          {req.status}
                        </Status>
                      </TableCell>
                      <TableCell>
                        {req.reviewedBy ? (
                          <div>
                            <div className="text-xs font-medium text-navy-900">
                              {req.reviewedBy}
                            </div>
                            {req.reviewNote ? (
                              <div className="max-w-xs truncate text-xs text-muted-foreground">
                                {req.reviewNote}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {req.status === "Pending"
                              ? `Submitted ${req.submittedAt}`
                              : "—"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      {/* Team leave balances (Admin & HR Manager only) */}
      {isManagerial ? (
        <section aria-labelledby="team-balances-heading" className="flex flex-col gap-3">
          <Card>
            <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle
                  id="team-balances-heading"
                  className="flex items-center gap-2 text-navy-900"
                >
                  <Users className="size-4 text-muted-foreground" aria-hidden />
                  Team leave balances
                </CardTitle>
                <CardDescription>
                  Remaining paid leave days and unpaid leave usage across{" "}
                  {activeRole === "Admin"
                    ? "all departments"
                    : "your assigned departments"}
                  .
                </CardDescription>
              </div>
              <Badge variant="outline">
                {visibleTeamProfiles.length} staff
              </Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Annual Remaining</TableHead>
                    <TableHead>Casual Remaining</TableHead>
                    <TableHead>Medical Remaining</TableHead>
                    <TableHead>No-Pay Used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleTeamProfiles.map((member) => {
                    const getRemaining = (
                      type: "Annual Leave" | "Casual Leave" | "Medical Leave"
                    ) => {
                      const item = member.balances.find((b) => b.type === type)
                      if (!item) return "—"
                      const rem = Math.max(
                        0,
                        item.allocated - item.used - item.pending
                      )
                      return `${rem} / ${item.allocated}`
                    }

                    return (
                      <TableRow key={member.employeeId}>
                        <TableCell>
                          <div className="font-medium text-navy-900">
                            {member.employeeName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {member.employeeCode} · {member.jobTitle}
                          </div>
                        </TableCell>
                        <TableCell>{member.department}</TableCell>
                        <TableCell className="font-medium text-navy-900">
                          {getRemaining("Annual Leave")}
                        </TableCell>
                        <TableCell className="font-medium text-navy-900">
                          {getRemaining("Casual Leave")}
                        </TableCell>
                        <TableCell className="font-medium text-navy-900">
                          {getRemaining("Medical Leave")}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {member.noPayDaysUsed}{" "}
                          {member.noPayDaysUsed === 1 ? "day" : "days"}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      ) : null}

      <LeaveRequestDialog
        open={requestDialogOpen}
        onClose={() => setRequestDialogOpen(false)}
        profile={activeProfile}
        onSubmit={handleSubmitRequest}
      />

      <LeaveDecisionDialog
        request={decisionTarget?.request ?? null}
        decision={decisionTarget?.decision ?? null}
        onClose={() => setDecisionTarget(null)}
        onConfirm={handleDecisionConfirm}
      />
    </div>
  )
}
