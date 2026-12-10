import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { canAccessRoute, type AuthenticatedUser } from "../roles"
import {
  canAccessEmployeeRecord,
  canManageEmployeeAccount,
  getAuthorizedSettingsSections,
  hasCapability,
  isWithinHrScope,
} from "../permissions"

const adminUser: AuthenticatedUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@pulsehr.lk",
  fullName: "Nimal Perera",
  avatarUrl: null,
  role: "Admin",
  status: "Active",
  hrPermissions: null,
}

const scopedHrManager: AuthenticatedUser = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "hr@pulsehr.lk",
  fullName: "Kavindi Silva",
  avatarUrl: null,
  role: "HR Manager",
  status: "Active",
  hrPermissions: {
    assignedDepartments: ["Engineering", "People Ops"],
    assignedLocations: ["Colombo HQ"],
    canManageEmployees: true,
    canManageAttendance: true,
    canApproveLeave: true,
    canManageHolidays: false,
    canManagePayroll: false,
    canViewReports: true,
  },
}

const hrManagerWithoutPermissions: AuthenticatedUser = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "hr-unassigned@pulsehr.lk",
  fullName: "Unassigned HR",
  avatarUrl: null,
  role: "HR Manager",
  status: "Active",
  hrPermissions: null,
}

const employeeUser: AuthenticatedUser = {
  id: "44444444-4444-4444-8444-444444444444",
  email: "employee@pulsehr.lk",
  fullName: "Kasun Fernando",
  avatarUrl: null,
  role: "Employee",
  status: "Active",
  hrPermissions: null,
}

const inactiveUser: AuthenticatedUser = {
  ...adminUser,
  id: "55555555-5555-4555-8555-555555555555",
  status: "Inactive",
}

describe("Admin authorization", () => {
  it("grants full route and capability access", () => {
    for (const route of [
      "/",
      "/employees",
      "/attendance",
      "/holidays",
      "/leave",
      "/payroll",
      "/reports",
      "/settings",
    ]) {
      assert.equal(canAccessRoute(adminUser, route), true)
    }

    assert.equal(hasCapability(adminUser, "system:manage"), true)
    assert.equal(hasCapability(adminUser, "accounts:manage"), true)
    assert.equal(hasCapability(adminUser, "audit:read"), true)
    assert.equal(hasCapability(adminUser, "payroll:write"), true)
    assert.equal(hasCapability(adminUser, "settings:company"), true)
    assert.equal(getAuthorizedSettingsSections(adminUser).length, 8)
  })

  it("allows managing other accounts but blocks self-demotion and self-deactivation", () => {
    assert.equal(
      canManageEmployeeAccount(
        adminUser,
        { profileId: employeeUser.id },
        "change_role"
      ).allowed,
      true
    )
    assert.equal(
      canManageEmployeeAccount(
        adminUser,
        { profileId: adminUser.id },
        "change_role"
      ).allowed,
      false
    )
    assert.equal(
      canManageEmployeeAccount(
        adminUser,
        { profileId: adminUser.id },
        "toggle_account_status"
      ).allowed,
      false
    )
  })
})

describe("HR Manager authorization", () => {
  it("fails closed when hr_manager_permissions row is missing", () => {
    assert.equal(canAccessRoute(hrManagerWithoutPermissions, "/employees"), false)
    assert.equal(canAccessRoute(hrManagerWithoutPermissions, "/payroll"), false)
    assert.equal(canAccessRoute(hrManagerWithoutPermissions, "/reports"), false)
    assert.equal(
      hasCapability(hrManagerWithoutPermissions, "employees:read"),
      false
    )
    assert.equal(
      isWithinHrScope(hrManagerWithoutPermissions.hrPermissions, {
        department: "Engineering",
        location: "Colombo HQ",
      }),
      false
    )
  })

  it("enforces module permissions and department/location scope", () => {
    assert.equal(canAccessRoute(scopedHrManager, "/"), true)
    assert.equal(canAccessRoute(scopedHrManager, "/employees"), true)
    assert.equal(canAccessRoute(scopedHrManager, "/reports"), true)
    assert.equal(canAccessRoute(scopedHrManager, "/payroll"), false)

    // In-scope Engineering @ Colombo HQ
    assert.equal(
      hasCapability(scopedHrManager, "employees:write", {
        department: "Engineering",
        location: "Colombo HQ",
      }),
      true
    )

    // Out-of-scope department or location
    assert.equal(
      hasCapability(scopedHrManager, "employees:write", {
        department: "Finance",
        location: "Colombo HQ",
      }),
      false
    )
    assert.equal(
      hasCapability(scopedHrManager, "employees:write", {
        department: "Engineering",
        location: "Kandy Branch",
      }),
      false
    )

    // Restricted capabilities
    assert.equal(hasCapability(scopedHrManager, "system:manage"), false)
    assert.equal(hasCapability(scopedHrManager, "accounts:manage"), false)
    assert.equal(hasCapability(scopedHrManager, "payroll:write"), false)
    assert.equal(hasCapability(scopedHrManager, "holidays:write"), false)
    assert.equal(hasCapability(scopedHrManager, "settings:company"), false)

    assert.deepEqual(getAuthorizedSettingsSections(scopedHrManager), [
      "profile",
      "notifications",
      "attendance",
      "schedules",
    ])
  })

  it("prevents unauthorized account management and Admin record tampering", () => {
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        { profileId: employeeUser.id },
        "change_role"
      ).allowed,
      false
    )
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        { profileId: employeeUser.id },
        "manage_hr_permissions"
      ).allowed,
      false
    )
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        { profileId: employeeUser.id },
        "toggle_account_status"
      ).allowed,
      false
    )
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        { profileId: employeeUser.id },
        "link_profile"
      ).allowed,
      false
    )

    // Cannot modify or deactivate an Admin even if in assigned department/location
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        {
          profileId: adminUser.id,
          role: "Admin",
          department: "Engineering",
          location: "Colombo HQ",
        },
        "update_employee"
      ).allowed,
      false
    )
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        {
          profileId: adminUser.id,
          role: "Admin",
          department: "Engineering",
          location: "Colombo HQ",
        },
        "deactivate_employee"
      ).allowed,
      false
    )

    // Can update/deactivate regular Employee inside assigned scope
    assert.equal(
      canManageEmployeeAccount(
        scopedHrManager,
        {
          profileId: employeeUser.id,
          role: "Employee",
          department: "Engineering",
          location: "Colombo HQ",
        },
        "update_employee"
      ).allowed,
      true
    )
  })
})

describe("Employee authorization", () => {
  it("restricts routes and capabilities to self-service only", () => {
    assert.equal(canAccessRoute(employeeUser, "/"), false)
    assert.equal(canAccessRoute(employeeUser, "/employees"), false)
    assert.equal(canAccessRoute(employeeUser, "/payroll"), false)
    assert.equal(canAccessRoute(employeeUser, "/reports"), false)

    assert.equal(canAccessRoute(employeeUser, "/attendance"), true)
    assert.equal(canAccessRoute(employeeUser, "/holidays"), true)
    assert.equal(canAccessRoute(employeeUser, "/leave"), true)
    assert.equal(canAccessRoute(employeeUser, "/settings"), true)

    assert.equal(hasCapability(employeeUser, "system:manage"), false)
    assert.equal(hasCapability(employeeUser, "employees:write"), false)
    assert.equal(hasCapability(employeeUser, "leave:approve"), false)
    assert.equal(hasCapability(employeeUser, "payroll:write"), false)
    assert.equal(hasCapability(employeeUser, "reports:view"), false)
    assert.equal(hasCapability(employeeUser, "holidays:read"), true)

    // Self-read allowed, other-employee read denied, self-write denied
    assert.equal(
      canAccessEmployeeRecord(
        employeeUser,
        {
          profileId: employeeUser.id,
          department: "Engineering",
          location: "Colombo HQ",
        },
        "read"
      ),
      true
    )
    assert.equal(
      canAccessEmployeeRecord(
        employeeUser,
        {
          profileId: "99999999-9999-4999-8999-999999999999",
          department: "Engineering",
          location: "Colombo HQ",
        },
        "read"
      ),
      false
    )
    assert.equal(
      canAccessEmployeeRecord(
        employeeUser,
        {
          profileId: employeeUser.id,
          department: "Engineering",
          location: "Colombo HQ",
        },
        "write"
      ),
      false
    )

    assert.equal(
      canManageEmployeeAccount(
        employeeUser,
        {
          profileId: employeeUser.id,
          role: "Employee",
          department: "Engineering",
          location: "Colombo HQ",
        },
        "create_employee"
      ).allowed,
      false
    )
    assert.deepEqual(getAuthorizedSettingsSections(employeeUser), [
      "profile",
      "notifications",
    ])
  })
})

describe("Inactive user fails closed", () => {
  it("denies all capabilities, record access, and settings sections", () => {
    assert.equal(hasCapability(inactiveUser, "system:manage"), false)
    assert.equal(
      canAccessEmployeeRecord(
        inactiveUser,
        {
          profileId: inactiveUser.id,
          department: "Engineering",
          location: "Colombo HQ",
        },
        "read"
      ),
      false
    )
    assert.deepEqual(getAuthorizedSettingsSections(inactiveUser), [])
  })
})
