"use client"

import { useMemo, useState, useTransition } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Search,
  UserCheck,
  UserMinus,
  X,
} from "lucide-react"
import type { AppRole } from "@/lib/auth/roles"
import {
  createEmployeeRecordAction,
  toggleEmployeeStatusAction,
  updateEmployeeRecordAction,
} from "@/app/actions/employee-management"
import { PageHeader } from "@/components/shell/page-header"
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
import {
  EmployeeFormDialog,
  type EmployeeFormValues,
} from "@/components/employees/employee-form-dialog"
import { EmployeeProfileDialog } from "@/components/employees/employee-profile-dialog"
import { EmployeeStatusDialog } from "@/components/employees/employee-status-dialog"
import {
  departments,
  employeeRoles,
  type Employee,
  type EmployeeRole,
  type EmployeeStatus,
} from "@/lib/mock-employees"

interface EmployeesDirectoryProps {
  initialEmployees: Employee[]
  currentUserId: string
  currentUserRole: AppRole
  canManageRoles: boolean
  canWriteEmployees: boolean
  allowedDepartments?: string[]
  initialError?: string | null
}

const statusFilters: Array<"All" | EmployeeStatus> = [
  "All",
  "Active",
  "Inactive",
]

function getNextEmployeeCode(employees: Employee[]) {
  const maxNum = employees.reduce((max, emp) => {
    const match = /\d+/.exec(emp.employeeCode)
    const num = match ? Number.parseInt(match[0], 10) : 0
    return Number.isNaN(num) ? max : Math.max(max, num)
  }, 225)
  return `EMP-${String(maxNum + 1).padStart(4, "0")}`
}

function EmployeesDirectory({
  initialEmployees,
  currentUserId,
  currentUserRole,
  canManageRoles,
  canWriteEmployees,
  allowedDepartments = [],
  initialError = null,
}: EmployeesDirectoryProps) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees)
  const [query, setQuery] = useState("")
  const [departmentFilter, setDepartmentFilter] = useState<string>("All")
  const [roleFilter, setRoleFilter] = useState<"All" | EmployeeRole>("All")
  const [statusFilter, setStatusFilter] = useState<"All" | EmployeeStatus>(
    "All"
  )

  const [formOpen, setFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [profileEmployeeId, setProfileEmployeeId] = useState<string | null>(
    null
  )
  const [statusTarget, setStatusTarget] = useState<Employee | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(initialError)
  const [isPending, startTransition] = useTransition()

  function canEditRow(emp: Employee): boolean {
    if (!canWriteEmployees) return false
    if (currentUserRole !== "Admin" && emp.role === "Admin") return false
    return true
  }

  function canToggleRowStatus(emp: Employee): boolean {
    if (!canEditRow(emp)) return false
    if (emp.profileId && emp.profileId === currentUserId) return false
    return true
  }

  const profileEmployee = useMemo(
    () => employees.find((e) => e.id === profileEmployeeId) ?? null,
    [employees, profileEmployeeId]
  )

  const stats = useMemo(() => {
    const active = employees.filter((e) => e.status === "Active").length
    const inactive = employees.length - active
    const deptCount = new Set(employees.map((e) => e.department)).size
    return {
      total: employees.length,
      active,
      inactive,
      deptCount,
    }
  }, [employees])

  const filteredEmployees = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return employees.filter((emp) => {
      if (
        departmentFilter !== "All" &&
        emp.department !== departmentFilter
      ) {
        return false
      }
      if (roleFilter !== "All" && emp.role !== roleFilter) {
        return false
      }
      if (statusFilter !== "All" && emp.status !== statusFilter) {
        return false
      }
      if (normalized.length > 0) {
        const haystack = [
          emp.fullName,
          emp.employeeCode,
          emp.email,
          emp.jobTitle,
          emp.department,
        ]
          .join(" ")
          .toLowerCase()
        if (!haystack.includes(normalized)) return false
      }
      return true
    })
  }, [employees, query, departmentFilter, roleFilter, statusFilter])

  const hasActiveFilters =
    query.trim().length > 0 ||
    departmentFilter !== "All" ||
    roleFilter !== "All" ||
    statusFilter !== "All"

  function resetFilters() {
    setQuery("")
    setDepartmentFilter("All")
    setRoleFilter("All")
    setStatusFilter("All")
  }

  function openAddForm() {
    setActionError(null)
    setEditingEmployee(null)
    setFormOpen(true)
  }

  function openEditForm(employee: Employee) {
    setActionError(null)
    setProfileEmployeeId(null)
    setEditingEmployee(employee)
    setFormOpen(true)
  }

  function handleFormSubmit(values: EmployeeFormValues) {
    setActionError(null)
    startTransition(async () => {
      if (editingEmployee) {
        const res = await updateEmployeeRecordAction({
          employeeId: editingEmployee.id,
          employeeCode: values.employeeCode,
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          department: values.department,
          role: canManageRoles ? values.role : undefined,
          jobTitle: values.jobTitle,
          employmentType: values.employmentType,
          startDate: values.startDate,
          location: values.location,
          manager: values.manager,
          notes: values.notes,
        })

        if (!res.ok) {
          setActionError(res.error)
          return
        }

        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === editingEmployee.id
              ? {
                  ...emp,
                  ...values,
                  role: res.data.role,
                }
              : emp
          )
        )
        setNotice(`Updated details for ${values.fullName}.`)
      } else {
        const res = await createEmployeeRecordAction({
          employeeCode: values.employeeCode,
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          department: values.department,
          role: canManageRoles ? values.role : "Employee",
          jobTitle: values.jobTitle,
          employmentType: values.employmentType,
          startDate: values.startDate,
          location: values.location,
          manager: values.manager,
          notes: values.notes,
        })

        if (!res.ok) {
          setActionError(res.error)
          return
        }

        setEmployees((prev) => [res.data, ...prev])
        setNotice(
          `Added ${res.data.fullName} (${res.data.employeeCode}) to Supabase directory.`
        )
      }
      setFormOpen(false)
      setEditingEmployee(null)
    })
  }

  function handleConfirmStatus(employee: Employee) {
    const nextStatus: EmployeeStatus =
      employee.status === "Active" ? "Inactive" : "Active"
    setActionError(null)

    startTransition(async () => {
      const res = await toggleEmployeeStatusAction({
        employeeId: employee.id,
        targetStatus: nextStatus,
      })

      if (!res.ok) {
        setActionError(res.error)
        return
      }

      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employee.id
            ? {
                ...emp,
                status: res.data.status,
                deactivatedAt: res.data.deactivatedAt,
              }
            : emp
        )
      )
      setStatusTarget(null)
      setNotice(
        res.data.status === "Inactive"
          ? `Deactivated ${employee.fullName}${res.data.accountSynced ? " and their login account" : ""}. Attendance, leave, and payroll history remain preserved.`
          : `Activated ${employee.fullName}${res.data.accountSynced ? " and their login account" : ""}.`
      )
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Employees"
        description="Manage employee records, roles, departments, and active status."
        action={
          canWriteEmployees ? (
            <Button type="button" onClick={openAddForm}>
              <Plus />
              Add Employee
            </Button>
          ) : undefined
        }
      />

      {actionError && !formOpen && !statusTarget ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-surface"
            aria-label="Dismiss error"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald/30 bg-accent px-4 py-3 text-sm text-navy-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-4 shrink-0 text-emerald" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface hover:text-navy-900"
            aria-label="Dismiss notification"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="py-4">
          <CardContent className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">
              Total records
            </span>
            <span className="text-2xl font-semibold text-navy-900">
              {stats.total}
            </span>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">
              Active staff
            </span>
            <span className="text-2xl font-semibold text-emerald">
              {stats.active}
            </span>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">
              Inactive
            </span>
            <span className="text-2xl font-semibold text-navy-900">
              {stats.inactive}
            </span>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">
              Departments
            </span>
            <span className="text-2xl font-semibold text-navy-900">
              {stats.deptCount}
            </span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-navy-900">Employee directory</CardTitle>
          <CardDescription>
            {filteredEmployees.length} of {employees.length} employees shown ·
            Records are deactivated, never deleted.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, ID, email, or title"
                  aria-label="Search employees"
                  className="pl-8"
                />
              </div>

              <NativeSelect
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="All">All departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </NativeSelect>

              <NativeSelect
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as "All" | EmployeeRole)
                }
              >
                <option value="All">All roles</option>
                {employeeRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {statusFilters.map((filter) => (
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
              {hasActiveFilters ? (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={resetFilters}
                >
                  Reset
                </Button>
              ) : null}
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmployees.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <p>No employees match your current search or filters.</p>
                      {hasActiveFilters ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={resetFilters}
                        >
                          Clear filters
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredEmployees.map((emp) => {
                  const isActive = emp.status === "Active"
                  return (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setProfileEmployeeId(emp.id)}
                          className="flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
                        >
                          <span className="font-medium text-navy-900 hover:text-emerald">
                            {emp.fullName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {emp.employeeCode} · {emp.jobTitle}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>{emp.department}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{emp.role}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {emp.email}
                      </TableCell>
                      <TableCell>
                        <Status tone={isActive ? "positive" : "neutral"}>
                          {emp.status}
                        </Status>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setProfileEmployeeId(emp.id)}
                            aria-label={`View profile for ${emp.fullName}`}
                            title="View profile"
                          >
                            <Eye />
                          </Button>
                          {canEditRow(emp) ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditForm(emp)}
                              aria-label={`Edit ${emp.fullName}`}
                              title="Edit details"
                            >
                              <Pencil />
                            </Button>
                          ) : null}
                          {canToggleRowStatus(emp) ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setActionError(null)
                                setStatusTarget(emp)
                              }}
                              aria-label={
                                isActive
                                  ? `Deactivate ${emp.fullName}`
                                  : `Activate ${emp.fullName}`
                              }
                              title={isActive ? "Deactivate" : "Activate"}
                            >
                              {isActive ? (
                                <UserMinus className="text-muted-foreground" />
                              ) : (
                                <UserCheck className="text-emerald" />
                              )}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <EmployeeFormDialog
        open={formOpen}
        employee={editingEmployee}
        suggestedCode={getNextEmployeeCode(employees)}
        canManageRoles={canManageRoles}
        allowedDepartments={allowedDepartments}
        isSubmitting={isPending}
        serverError={formOpen ? actionError : null}
        onClose={() => {
          setFormOpen(false)
          setEditingEmployee(null)
          setActionError(null)
        }}
        onSubmit={handleFormSubmit}
      />

      <EmployeeProfileDialog
        employee={profileEmployee}
        canEdit={profileEmployee ? canEditRow(profileEmployee) : false}
        canToggleStatus={
          profileEmployee ? canToggleRowStatus(profileEmployee) : false
        }
        onClose={() => setProfileEmployeeId(null)}
        onEdit={openEditForm}
        onToggleStatus={(emp) => {
          setActionError(null)
          setStatusTarget(emp)
        }}
      />

      <EmployeeStatusDialog
        employee={statusTarget}
        isSubmitting={isPending}
        serverError={statusTarget ? actionError : null}
        onClose={() => {
          setStatusTarget(null)
          setActionError(null)
        }}
        onConfirm={handleConfirmStatus}
      />
    </div>
  )
}

export { EmployeesDirectory }
