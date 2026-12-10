import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { EmployeesDirectory } from "@/components/employees/employees-directory"
import { hasCapability } from "@/lib/auth/permissions"
import { requireRoleAccess } from "@/lib/auth/server"
import { loadScopedEmployees } from "@/lib/employees/queries"
import { createClient } from "@/lib/supabase/server"

async function AuthorizedEmployeesDirectory() {
  const user = await requireRoleAccess(["Admin", "HR Manager"], "/employees")
  const supabase = await createClient()
  const { employees, error } = await loadScopedEmployees(supabase, user)

  return (
    <EmployeesDirectory
      initialEmployees={employees}
      currentUserId={user.id}
      currentUserRole={user.role}
      canManageRoles={user.role === "Admin"}
      canWriteEmployees={hasCapability(user, "employees:write")}
      allowedDepartments={
        user.role === "HR Manager"
          ? (user.hrPermissions?.assignedDepartments ?? [])
          : []
      }
      initialError={error}
    />
  )
}

export default function EmployeesPage() {
  return (
    <AppShell allowedRoles={["Admin", "HR Manager"]} pathname="/employees">
      <Suspense
        fallback={
          <div className="mx-auto h-48 w-full max-w-6xl animate-pulse rounded-xl bg-muted/50" />
        }
      >
        <AuthorizedEmployeesDirectory />
      </Suspense>
    </AppShell>
  )
}
