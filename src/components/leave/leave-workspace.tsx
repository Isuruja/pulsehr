"use client"

import { useMemo, useState } from "react"
import {
  AlertCircle,
  Check,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"
import {
  cancelLeaveRequestAction,
  reviewLeaveRequestAction,
  submitLeaveRequestAction,
} from "@/app/actions/leave-management"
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
  LEAVE_TYPES,
  type EmployeeLeaveProfile,
  type LeaveRequestItem,
  type LeaveStatus,
  type LeaveType,
  type LeaveWorkspaceData,
} from "@/lib/leave/types"

function formatDateRange(startDate: string, endDate: string) {
  const formatOne = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number)
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
      timeZone: "UTC",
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

export function LeaveWorkspace({
  initialData,
}: {
  initialData: LeaveWorkspaceData
}) {
  const [requests, setRequests] = useState<LeaveRequestItem[]>(
    initialData.requests
  )
  const [profiles, setProfiles] = useState<EmployeeLeaveProfile[]>(
    initialData.profiles
  )

  const [requestDialogOpen, setRequestDialogOpen] = useState(false)
  const [decisionTarget, setDecisionTarget] = useState<{
    request: LeaveRequestItem
    decision: "Approved" | "Rejected"
  } | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(
    initialData.error
  )

  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<LeaveType | "All">("All")
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | "All">("All")
  const [departmentFilter, setDepartmentFilter] = useState<string>("All")

  const { currentUser, currentEmployeeId, leaveYear, todayIso, holidays } =
    initialData
  const isManagerial =
    currentUser.role === "Admin" ||
    (currentUser.role === "HR Manager" && currentUser.canApproveLeave)

  const activeProfile = useMemo(() => {
    if (currentEmployeeId) {
      return (
        profiles.find((p) => p.employeeId === currentEmployeeId) ?? null
      )
    }
    return null
  }, [profiles, currentEmployeeId])

  const canCreateRequest = useMemo(() => {
    if (activeProfile && activeProfile.status === "Active") return true
    if (isManagerial && profiles.some((p) => p.status === "Active")) return true
    return false
  }, [activeProfile, isManagerial, profiles])

  const pendingRequests = useMemo(() => {
    return requests
      .filter((req) => req.status === "Pending")
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
  }, [requests])

  const historyRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return requests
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
    requests,
    searchQuery,
    typeFilter,
    statusFilter,
    isManagerial,
    departmentFilter,
  ])

  const visibleTeamProfiles = useMemo(() => {
    if (!isManagerial) return []
    return profiles
  }, [profiles, isManagerial])

  const handleSubmitRequest = async (
    values: LeaveRequestFormValues
  ): Promise<string | null> => {
    setActionError(null)
    const result = await submitLeaveRequestAction(values)
    if (!result.ok) {
      return result.error
    }

    const created = result.data
    setRequests((prev) => [created, ...prev])

    if (
      created.leaveType !== "No-Pay Leave" &&
      Number(created.startDate.slice(0, 4)) === leaveYear
    ) {
      setProfiles((prev) =>
        prev.map((profile) => {
          if (profile.employeeId !== created.employeeId) return profile
          return {
            ...profile,
            balances: profile.balances.map((b) =>
              b.type === created.leaveType
                ? { ...b, pending: b.pending + created.daysCount }
                : b
            ),
          }
        })
      )
    }

    return null
  }

  const handleDecisionConfirm = async (
    requestId: string,
    decision: "Approved" | "Rejected",
    note: string
  ): Promise<string | null> => {
    setActionError(null)
    const result = await reviewLeaveRequestAction({
      requestId,
      decision,
      reviewNote: note,
    })
    if (!result.ok) {
      return result.error
    }

    const updated = result.data
    setRequests((prev) =>
      prev.map((req) => (req.id === requestId ? updated : req))
    )

    if (Number(updated.startDate.slice(0, 4)) === leaveYear) {
      setProfiles((prev) =>
        prev.map((profile) => {
          if (profile.employeeId !== updated.employeeId) return profile

          if (updated.leaveType === "No-Pay Leave") {
            return decision === "Approved"
              ? {
                  ...profile,
                  noPayDaysUsed: profile.noPayDaysUsed + updated.daysCount,
                }
              : profile
          }

          return {
            ...profile,
            balances: profile.balances.map((b) => {
              if (b.type !== updated.leaveType) return b
              const nextPending = Math.max(0, b.pending - updated.daysCount)
              const nextUsed =
                decision === "Approved" ? b.used + updated.daysCount : b.used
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

    return null
  }

  const handleCancelOwnRequest = async (requestId: string) => {
    setActionError(null)
    setCancellingId(requestId)
    const result = await cancelLeaveRequestAction(requestId)
    setCancellingId(null)

    if (!result.ok) {
      setActionError(result.error)
      return
    }

    const updated = result.data
    setRequests((prev) =>
      prev.map((req) => (req.id === requestId ? updated : req))
    )

    if (
      updated.leaveType !== "No-Pay Leave" &&
      Number(updated.startDate.slice(0, 4)) === leaveYear
    ) {
      setProfiles((prev) =>
        prev.map((profile) => {
          if (profile.employeeId !== updated.employeeId) return profile
          return {
            ...profile,
            balances: profile.balances.map((b) =>
              b.type === updated.leaveType
                ? { ...b, pending: Math.max(0, b.pending - updated.daysCount) }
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
          isManagerial
            ? "Review pending leave requests, manage approvals within your role scope, and monitor leave balances."
            : "View your leave balances, submit new requests, and track your leave history."
        }
        action={
          <Button
            onClick={() => setRequestDialogOpen(true)}
            disabled={!canCreateRequest}
          >
            <Plus aria-hidden />
            Request Leave
          </Button>
        }
      />

      {actionError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          <span>{actionError}</span>
        </div>
      ) : null}

      {/* Verified role & permission scope */}
      <Card>
        <CardContent className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 sm:items-center">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-emerald sm:mt-0"
              aria-hidden
            />
            <div className="min-w-0 text-sm">
              <span className="font-medium text-navy-900">
                {currentUser.fullName}
              </span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              <span className="text-muted-foreground">
                {activeProfile?.jobTitle ?? currentUser.role}
              </span>
              <p className="text-xs text-muted-foreground">
                {currentUser.scopeLabel}
              </p>
            </div>
          </div>
          <Badge variant="outline">{currentUser.role}</Badge>
        </CardContent>
      </Card>

      {/* Leave balance display */}
      {activeProfile ? (
        <section
          aria-labelledby="leave-balances-heading"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <SectionLabel id="leave-balances-heading">
              {currentUser.role === "Employee"
                ? "Your leave balances"
                : `Your leave balances (${activeProfile.employeeName})`}
            </SectionLabel>
            <span className="text-xs text-muted-foreground">
              {leaveYear} entitlement · Sri Lankan holidays excluded
            </span>
          </div>
          <LeaveBalanceCards profile={activeProfile} />
        </section>
      ) : (
        <Card>
          <CardContent className="py-4 text-sm text-muted-foreground">
            Your user account is not linked to an employee record yet.{" "}
            {isManagerial
              ? "You can still review team leave requests and submit requests on behalf of active staff."
              : "Contact an Admin to link your profile to an employee record before submitting leave."}
          </CardContent>
        </Card>
      )}

      {/* Pending requests */}
      <section
        aria-labelledby="pending-requests-heading"
        className="flex flex-col gap-3"
      >
        <Card>
          <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle id="pending-requests-heading" className="text-navy-900">
                {isManagerial ? "Pending approvals" : "Your pending requests"}
              </CardTitle>
              <CardDescription>
                {isManagerial
                  ? currentUser.role === "Admin"
                    ? "All organization leave requests awaiting decision."
                    : "Leave requests within your assigned scope awaiting decision."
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
                  const isOwnRequest =
                    Boolean(currentEmployeeId) &&
                    req.employeeId === currentEmployeeId
                  const canApproveThis =
                    isManagerial &&
                    (!isOwnRequest || currentUser.role === "Admin")
                  const isCancelling = cancellingId === req.id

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
                        {canApproveThis ? (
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
                        ) : null}

                        {isOwnRequest ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isCancelling}
                            onClick={() => handleCancelOwnRequest(req.id)}
                          >
                            {isCancelling
                              ? "Cancelling..."
                              : isManagerial
                              ? "Withdraw"
                              : "Cancel request"}
                          </Button>
                        ) : null}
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
      <section
        aria-labelledby="leave-history-heading"
        className="flex flex-col gap-3"
      >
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
                {LEAVE_TYPES.map((type) => (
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
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                >
                  <option value="All">All accessible departments</option>
                  {initialData.departments.map((dept) => (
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
                              : req.cancelledAt
                              ? `Cancelled ${req.cancelledAt}`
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

      {/* Team leave balances (Admin & authorized HR Manager only) */}
      {isManagerial ? (
        <section
          aria-labelledby="team-balances-heading"
          className="flex flex-col gap-3"
        >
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
                  {currentUser.role === "Admin"
                    ? "all departments"
                    : "your assigned scope"}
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
                  {visibleTeamProfiles.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-sm text-muted-foreground"
                      >
                        No employees found within your leave scope.
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleTeamProfiles.map((member) => {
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
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      ) : null}

      <LeaveRequestDialog
        open={requestDialogOpen}
        onClose={() => setRequestDialogOpen(false)}
        profiles={profiles}
        defaultEmployeeId={currentEmployeeId}
        canSelectEmployee={isManagerial}
        holidays={holidays}
        todayIso={todayIso}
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
