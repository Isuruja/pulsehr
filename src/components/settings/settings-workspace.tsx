"use client"

import { useMemo, useState } from "react"
import {
  Banknote,
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Shield,
  User,
} from "lucide-react"
import { cn } from "cn"
import { PageHeader } from "@/components/shell/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { NativeSelect } from "@/components/ui/native-select"
import {
  AttendanceSettingsSection,
  CompanyInfoSection,
  HolidaySettingsSection,
  NotificationSettingsSection,
  PayrollConfigSection,
  ProfileSettingsSection,
  UsersRolesSection,
  WorkSchedulesSection,
} from "@/components/settings/settings-sections"
import { employeeRoles, type EmployeeRole } from "@/lib/mock-employees"
import {
  initialAttendancePolicy,
  initialCompanyInfo,
  initialHolidayPolicy,
  initialManagedUsers,
  initialNotifications,
  initialPayrollConfig,
  initialWorkSchedules,
  roleProfilePresets,
  settingsSections,
  type AttendancePolicySettings,
  type CompanyInfoSettings,
  type HolidayPolicySettings,
  type ManagedUserRoleRow,
  type NotificationPreferences,
  type PayrollConfigSettings,
  type ProfileSettings,
  type SettingsSectionId,
  type WorkScheduleItem,
} from "@/lib/mock-settings"

const sectionIcons: Record<
  SettingsSectionId,
  React.ComponentType<{ className?: string }>
> = {
  profile: User,
  notifications: Bell,
  company: Building2,
  "users-roles": Shield,
  attendance: CalendarCheck,
  schedules: Clock,
  holidays: CalendarDays,
  payroll: Banknote,
}

const roleAccessSummaries: Record<EmployeeRole, string> = {
  Admin: "Full access · Company, roles, policies, and personal settings",
  "HR Manager":
    "Assigned operational scope · Attendance, schedules, holidays, payroll, and profile",
  Employee: "Self-service only · Personal profile and notification preferences",
}

export function SettingsWorkspace() {
  const [activeRole, setActiveRole] = useState<EmployeeRole>("Admin")
  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>("profile")
  const [saveNotice, setSaveNotice] = useState<string | null>(null)

  const [profilesByRole, setProfilesByRole] = useState<
    Record<EmployeeRole, ProfileSettings>
  >(roleProfilePresets)
  const [notifications, setNotifications] =
    useState<NotificationPreferences>(initialNotifications)
  const [companyInfo, setCompanyInfo] =
    useState<CompanyInfoSettings>(initialCompanyInfo)
  const [managedUsers, setManagedUsers] =
    useState<ManagedUserRoleRow[]>(initialManagedUsers)
  const [attendancePolicy, setAttendancePolicy] =
    useState<AttendancePolicySettings>(initialAttendancePolicy)
  const [workSchedules, setWorkSchedules] =
    useState<WorkScheduleItem[]>(initialWorkSchedules)
  const [holidayPolicy, setHolidayPolicy] =
    useState<HolidayPolicySettings>(initialHolidayPolicy)
  const [payrollConfig, setPayrollConfig] =
    useState<PayrollConfigSettings>(initialPayrollConfig)

  const visibleSections = useMemo(
    () =>
      settingsSections.filter((section) =>
        section.allowedRoles.includes(activeRole)
      ),
    [activeRole]
  )

  const effectiveSection = visibleSections.some((s) => s.id === activeSection)
    ? activeSection
    : visibleSections[0].id

  const handleRoleSwitch = (nextRole: EmployeeRole) => {
    setActiveRole(nextRole)
    setSaveNotice(null)
    const allowed = settingsSections.filter((s) =>
      s.allowedRoles.includes(nextRole)
    )
    if (!allowed.some((s) => s.id === activeSection)) {
      setActiveSection(allowed[0].id)
    }
  }

  const handleSave = (sectionLabel: string) => {
    setSaveNotice(
      `${sectionLabel} updated in mock state (no backend persistence).`
    )
  }

  const handleUserRoleChange = (userId: string, role: EmployeeRole) => {
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              role,
              assignedScope:
                role === "Admin"
                  ? "Full organization & permissions"
                  : role === "HR Manager"
                    ? "Assigned departments"
                    : "Self-service only",
            }
          : u
      )
    )
  }

  const handleToggleUserStatus = (userId: string) => {
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === "Active" ? "Inactive" : "Active" }
          : u
      )
    )
  }

  const handleToggleScheduleStatus = (scheduleId: string) => {
    setWorkSchedules((prev) =>
      prev.map((sch) =>
        sch.id === scheduleId
          ? {
              ...sch,
              status: sch.status === "Active" ? "Inactive" : "Active",
            }
          : sch
      )
    )
  }

  const currentProfile = profilesByRole[activeRole]

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Role-appropriate organization, attendance, holiday, payroll, and personal preferences."
        action={
          <div className="flex items-center gap-2">
            <label
              htmlFor="settings-role-preview"
              className="text-xs font-medium text-muted-foreground"
            >
              Preview role
            </label>
            <NativeSelect
              id="settings-role-preview"
              value={activeRole}
              onChange={(e) => handleRoleSwitch(e.target.value as EmployeeRole)}
              className="h-9 min-w-36"
            >
              {employeeRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </NativeSelect>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs text-muted-foreground">
        <span>
          Active view:{" "}
          <strong className="font-medium text-navy-900">{activeRole}</strong> ·{" "}
          {roleAccessSummaries[activeRole]}
        </span>
        <span>
          {visibleSections.length} of {settingsSections.length} sections visible
        </span>
      </div>

      {saveNotice ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm text-navy-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-emerald" aria-hidden />
            {saveNotice}
          </span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="text-xs font-medium text-muted-foreground hover:text-navy-900"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
        {/* Role-filtered settings navigation */}
        <Card className="h-fit">
          <CardContent className="p-2">
            <nav aria-label="Settings sections">
              <ul className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
                {visibleSections.map((section) => {
                  const Icon = sectionIcons[section.id]
                  const selected = effectiveSection === section.id
                  return (
                    <li key={section.id} className="shrink-0">
                      <button
                        type="button"
                        aria-current={selected ? "page" : undefined}
                        onClick={() => setActiveSection(section.id)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald",
                          selected
                            ? "bg-emerald/10 text-emerald"
                            : "text-navy-900 hover:bg-canvas"
                        )}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden />
                        <span>{section.label}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </CardContent>
        </Card>

        {/* Active settings section */}
        <div className="min-w-0">
          {effectiveSection === "profile" ? (
            <ProfileSettingsSection
              profile={currentProfile}
              onChange={(next) =>
                setProfilesByRole((prev) => ({
                  ...prev,
                  [activeRole]: next,
                }))
              }
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "notifications" ? (
            <NotificationSettingsSection
              notifications={notifications}
              onChange={setNotifications}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "company" ? (
            <CompanyInfoSection
              company={companyInfo}
              onChange={setCompanyInfo}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "users-roles" ? (
            <UsersRolesSection
              users={managedUsers}
              onRoleChange={handleUserRoleChange}
              onToggleStatus={handleToggleUserStatus}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "attendance" ? (
            <AttendanceSettingsSection
              policy={attendancePolicy}
              onChange={setAttendancePolicy}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "schedules" ? (
            <WorkSchedulesSection
              schedules={workSchedules}
              onToggleStatus={handleToggleScheduleStatus}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "holidays" ? (
            <HolidaySettingsSection
              holidayPolicy={holidayPolicy}
              onChange={setHolidayPolicy}
              onSave={handleSave}
            />
          ) : null}

          {effectiveSection === "payroll" ? (
            <PayrollConfigSection
              config={payrollConfig}
              onChange={setPayrollConfig}
              onSave={handleSave}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}
