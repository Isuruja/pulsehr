"use client"

import { ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FormGrid } from "@/components/ui/field"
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
import { employeeRoles, type EmployeeRole } from "@/lib/mock-employees"
import {
  type AttendancePolicySettings,
  type CompanyInfoSettings,
  type HolidayPolicySettings,
  type ManagedUserRoleRow,
  type NotificationPreferences,
  type PayrollConfigSettings,
  type ProfileSettings,
  type WorkScheduleItem,
} from "@/lib/mock-settings"

function ToggleRow({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label
      htmlFor={id}
      className="flex items-start justify-between gap-4 rounded-lg border border-line bg-canvas px-4 py-3"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-navy-900">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-emerald disabled:opacity-60"
      />
    </label>
  )
}

export function ProfileSettingsSection({
  profile,
  onChange,
  onSave,
}: {
  profile: ProfileSettings
  onChange: (next: ProfileSettings) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Profile settings</CardTitle>
        <CardDescription>
          Manage your personal contact information, emergency contact, and
          check-in verification preferences.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <FormGrid>
          <Field label="Employee code" htmlFor="prof-code">
            <Input id="prof-code" value={profile.employeeCode} disabled />
          </Field>
          <Field label="Full name" htmlFor="prof-name">
            <Input
              id="prof-name"
              value={profile.fullName}
              onChange={(e) =>
                onChange({ ...profile, fullName: e.target.value })
              }
            />
          </Field>
          <Field label="Work email" htmlFor="prof-email">
            <Input
              id="prof-email"
              type="email"
              value={profile.email}
              onChange={(e) => onChange({ ...profile, email: e.target.value })}
            />
          </Field>
          <Field label="Phone number" htmlFor="prof-phone">
            <Input
              id="prof-phone"
              value={profile.phone}
              onChange={(e) => onChange({ ...profile, phone: e.target.value })}
            />
          </Field>
          <Field label="Department" htmlFor="prof-dept">
            <Input id="prof-dept" value={profile.department} disabled />
          </Field>
          <Field label="Job title" htmlFor="prof-title">
            <Input id="prof-title" value={profile.jobTitle} disabled />
          </Field>
          <Field label="Emergency contact" htmlFor="prof-ec-name">
            <Input
              id="prof-ec-name"
              value={profile.emergencyContactName}
              onChange={(e) =>
                onChange({ ...profile, emergencyContactName: e.target.value })
              }
            />
          </Field>
          <Field label="Emergency phone" htmlFor="prof-ec-phone">
            <Input
              id="prof-ec-phone"
              value={profile.emergencyContactPhone}
              onChange={(e) =>
                onChange({ ...profile, emergencyContactPhone: e.target.value })
              }
            />
          </Field>
        </FormGrid>

        <div className="space-y-2.5">
          <ToggleRow
            id="prof-face-consent"
            label="Webcam face check-in consent"
            description="Allow camera activation only during explicit check-in attempts. PIN fallback remains always available."
            checked={profile.faceConsentEnabled}
            onChange={(checked) =>
              onChange({ ...profile, faceConsentEnabled: checked })
            }
          />
          <ToggleRow
            id="prof-pin-ready"
            label="Check-in PIN enabled"
            description="Your 4-digit fallback PIN is active for check-in when camera verification is skipped."
            checked={profile.pinConfigured}
            disabled
            onChange={() => {}}
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("Profile settings")}>
            Save profile
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function NotificationSettingsSection({
  notifications,
  onChange,
  onSave,
}: {
  notifications: NotificationPreferences
  onChange: (next: NotificationPreferences) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Notification preferences</CardTitle>
        <CardDescription>
          Choose which attendance, leave, holiday, and payroll updates trigger
          alerts.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2.5">
          <ToggleRow
            id="notif-att"
            label="Attendance & check-in reminders"
            description="Receive reminders if check-in or check-out is missing on scheduled workdays."
            checked={notifications.attendanceReminders}
            onChange={(checked) =>
              onChange({ ...notifications, attendanceReminders: checked })
            }
          />
          <ToggleRow
            id="notif-leave"
            label="Leave request & approval alerts"
            description="Notify immediately when leave requests are submitted, approved, or rejected."
            checked={notifications.leaveApprovalAlerts}
            onChange={(checked) =>
              onChange({ ...notifications, leaveApprovalAlerts: checked })
            }
          />
          <ToggleRow
            id="notif-holiday"
            label="Sri Lankan holiday calendar updates"
            description="Alert when new Poya days, public holidays, or company holidays are published."
            checked={notifications.holidayCalendarUpdates}
            onChange={(checked) =>
              onChange({ ...notifications, holidayCalendarUpdates: checked })
            }
          />
          <ToggleRow
            id="notif-payslip"
            label="Payslip issued notifications"
            description="Receive an email notice as soon as monthly payslips are published."
            checked={notifications.payslipIssuedAlerts}
            onChange={(checked) =>
              onChange({ ...notifications, payslipIssuedAlerts: checked })
            }
          />
          <ToggleRow
            id="notif-digest"
            label="Weekly summary digest"
            description="Send a Monday morning summary of upcoming holidays and pending items."
            checked={notifications.weeklyDigestEmail}
            onChange={(checked) =>
              onChange({ ...notifications, weeklyDigestEmail: checked })
            }
          />
          <ToggleRow
            id="notif-inapp"
            label="In-app banner alerts"
            description="Show confirmation and reminder banners inside the PulseHR workspace."
            checked={notifications.inAppAlerts}
            onChange={(checked) =>
              onChange({ ...notifications, inAppAlerts: checked })
            }
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button
            type="button"
            onClick={() => onSave("Notification preferences")}
          >
            Save preferences
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function CompanyInfoSection({
  company,
  onChange,
  onSave,
}: {
  company: CompanyInfoSettings
  onChange: (next: CompanyInfoSettings) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Company information</CardTitle>
        <CardDescription>
          Organization identity, statutory registration numbers, and primary
          Colombo HQ details.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <FormGrid>
          <Field label="Display name" htmlFor="comp-name">
            <Input
              id="comp-name"
              value={company.companyName}
              onChange={(e) =>
                onChange({ ...company, companyName: e.target.value })
              }
            />
          </Field>
          <Field label="Legal entity name" htmlFor="comp-legal">
            <Input
              id="comp-legal"
              value={company.legalName}
              onChange={(e) =>
                onChange({ ...company, legalName: e.target.value })
              }
            />
          </Field>
          <Field label="Registration number" htmlFor="comp-reg">
            <Input
              id="comp-reg"
              value={company.registrationNo}
              onChange={(e) =>
                onChange({ ...company, registrationNo: e.target.value })
              }
            />
          </Field>
          <Field label="Tax ID (TIN)" htmlFor="comp-tax">
            <Input
              id="comp-tax"
              value={company.taxId}
              onChange={(e) => onChange({ ...company, taxId: e.target.value })}
            />
          </Field>
          <Field label="Timezone" htmlFor="comp-tz">
            <Input id="comp-tz" value={company.timezone} disabled />
          </Field>
          <Field label="Default currency" htmlFor="comp-curr">
            <Input id="comp-curr" value={company.currency} disabled />
          </Field>
          <Field label="Support email" htmlFor="comp-email">
            <Input
              id="comp-email"
              type="email"
              value={company.supportEmail}
              onChange={(e) =>
                onChange({ ...company, supportEmail: e.target.value })
              }
            />
          </Field>
          <Field label="Support phone" htmlFor="comp-phone">
            <Input
              id="comp-phone"
              value={company.supportPhone}
              onChange={(e) =>
                onChange({ ...company, supportPhone: e.target.value })
              }
            />
          </Field>
          <Field
            label="Headquarters address"
            htmlFor="comp-addr"
            className="md:col-span-2"
          >
            <Input
              id="comp-addr"
              value={company.address}
              onChange={(e) =>
                onChange({ ...company, address: e.target.value })
              }
            />
          </Field>
        </FormGrid>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("Company information")}>
            Save company info
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function UsersRolesSection({
  users,
  onRoleChange,
  onToggleStatus,
  onSave,
}: {
  users: ManagedUserRoleRow[]
  onRoleChange: (userId: string, role: EmployeeRole) => void
  onToggleStatus: (userId: string) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">User and role settings</CardTitle>
        <CardDescription>
          Assign Admin, HR Manager, or Employee roles. Accounts are deactivated
          rather than deleted so attendance and payroll history stays intact.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Assigned Scope</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-medium text-navy-900">
                      {u.fullName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {u.employeeCode} · {u.email}
                    </div>
                  </TableCell>
                  <TableCell>{u.department}</TableCell>
                  <TableCell>
                    <NativeSelect
                      value={u.role}
                      aria-label={`Role for ${u.fullName}`}
                      onChange={(e) =>
                        onRoleChange(u.id, e.target.value as EmployeeRole)
                      }
                      className="h-8 min-w-32 text-xs"
                    >
                      {employeeRoles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </NativeSelect>
                  </TableCell>
                  <TableCell className="max-w-56 text-xs text-muted-foreground">
                    {u.assignedScope}
                  </TableCell>
                  <TableCell>
                    <Status
                      tone={u.status === "Active" ? "positive" : "neutral"}
                    >
                      {u.status}
                    </Status>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => onToggleStatus(u.id)}
                    >
                      {u.status === "Active" ? "Deactivate" : "Reactivate"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("User and role settings")}>
            Save role assignments
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function AttendanceSettingsSection({
  policy,
  onChange,
  onSave,
}: {
  policy: AttendancePolicySettings
  onChange: (next: AttendancePolicySettings) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Attendance settings</CardTitle>
        <CardDescription>
          Configure consent-first face verification, mandatory PIN fallback, and
          late arrival thresholds.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <FormGrid>
          <Field label="Late arrival grace period (minutes)" htmlFor="att-grace">
            <Input
              id="att-grace"
              type="number"
              min={0}
              max={60}
              value={policy.graceMinutes}
              onChange={(e) =>
                onChange({
                  ...policy,
                  graceMinutes: Number(e.target.value) || 0,
                })
              }
            />
          </Field>
          <Field label="Half-day threshold (hours)" htmlFor="att-halfday">
            <Input
              id="att-halfday"
              type="number"
              min={1}
              max={8}
              value={policy.halfDayThresholdHours}
              onChange={(e) =>
                onChange({
                  ...policy,
                  halfDayThresholdHours: Number(e.target.value) || 4,
                })
              }
            />
          </Field>
        </FormGrid>

        <div className="space-y-2.5">
          <ToggleRow
            id="att-face-enabled"
            label="Enable webcam face verification"
            description="Allow staff to check in using browser-based face verification."
            checked={policy.faceVerificationEnabled}
            onChange={(checked) =>
              onChange({ ...policy, faceVerificationEnabled: checked })
            }
          />
          <ToggleRow
            id="att-consent"
            label="Require explicit consent before camera activation"
            description="Camera stays off until the employee explicitly consents for that attempt."
            checked={policy.requireExplicitConsent}
            disabled
            onChange={() => {}}
          />
          <ToggleRow
            id="att-pin"
            label="Always show PIN fallback before capture"
            description="Employees can switch to 4-digit PIN check-in at any time."
            checked={policy.pinFallbackAlwaysAvailable}
            disabled
            onChange={() => {}}
          />
          <ToggleRow
            id="att-biometric-guard"
            label="Exclude face images & embeddings from logs and reports"
            description="Enforced privacy invariant across analytics, exports, and audit logs."
            checked={policy.excludeBiometricsFromReports}
            disabled
            onChange={() => {}}
          />
          <ToggleRow
            id="att-reminder"
            label="Auto check-out reminder"
            description="Send an end-of-shift reminder if no check-out is recorded."
            checked={policy.autoCheckoutReminder}
            onChange={(checked) =>
              onChange({ ...policy, autoCheckoutReminder: checked })
            }
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("Attendance settings")}>
            Save attendance rules
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function WorkSchedulesSection({
  schedules,
  onToggleStatus,
  onSave,
}: {
  schedules: WorkScheduleItem[]
  onToggleStatus: (scheduleId: string) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Work schedules</CardTitle>
        <CardDescription>
          Manage shift templates and working hours across Colombo HQ and
          branch offices.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Schedule Name</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Work Days</TableHead>
                <TableHead>Hours</TableHead>
                <TableHead className="text-right">Break</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.map((sch) => (
                <TableRow key={sch.id}>
                  <TableCell className="font-medium text-navy-900">
                    {sch.name}
                  </TableCell>
                  <TableCell>{sch.location}</TableCell>
                  <TableCell>{sch.workDays}</TableCell>
                  <TableCell>
                    {sch.startTime} – {sch.endTime}
                  </TableCell>
                  <TableCell className="text-right">
                    {sch.breakMinutes} min
                  </TableCell>
                  <TableCell>
                    <Status
                      tone={sch.status === "Active" ? "positive" : "neutral"}
                    >
                      {sch.status}
                    </Status>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => onToggleStatus(sch.id)}
                    >
                      {sch.status === "Active" ? "Deactivate" : "Activate"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("Work schedules")}>
            Save schedules
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function HolidaySettingsSection({
  holidayPolicy,
  onChange,
  onSave,
}: {
  holidayPolicy: HolidayPolicySettings
  onChange: (next: HolidayPolicySettings) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Holiday settings</CardTitle>
        <CardDescription>
          Sri Lankan statutory holiday calendar and automatic absence exclusion
          rules.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <FormGrid>
          <Field label="Active holiday calendar" htmlFor="hol-cal">
            <Input
              id="hol-cal"
              value={holidayPolicy.countryCalendar}
              disabled
            />
          </Field>
          <Field label="Default holiday scope" htmlFor="hol-scope">
            <NativeSelect
              id="hol-scope"
              value={holidayPolicy.defaultScope}
              onChange={(e) =>
                onChange({ ...holidayPolicy, defaultScope: e.target.value })
              }
            >
              <option value="All Staff">All Staff</option>
              <option value="Colombo HQ">Colombo HQ</option>
              <option value="Operations & Retail">Operations & Retail</option>
            </NativeSelect>
          </Field>
        </FormGrid>

        <div className="space-y-2.5">
          <ToggleRow
            id="hol-excl-public"
            label="Exclude Public Holidays from absence calculations"
            description="Statutory public holidays do not count as absent or leave days."
            checked={holidayPolicy.excludePublicHolidaysFromAbsence}
            onChange={(checked) =>
              onChange({
                ...holidayPolicy,
                excludePublicHolidaysFromAbsence: checked,
              })
            }
          />
          <ToggleRow
            id="hol-excl-poya"
            label="Exclude Full Moon Poya Days from absence calculations"
            description="Monthly Poya holidays are automatically excluded from leave and absence totals."
            checked={holidayPolicy.excludePoyaDaysFromAbsence}
            onChange={(checked) =>
              onChange({
                ...holidayPolicy,
                excludePoyaDaysFromAbsence: checked,
              })
            }
          />
          <ToggleRow
            id="hol-excl-company"
            label="Exclude Company Holidays from absence calculations"
            description="Custom organization-wide holidays are excluded for their assigned scope."
            checked={holidayPolicy.excludeCompanyHolidaysFromAbsence}
            onChange={(checked) =>
              onChange({
                ...holidayPolicy,
                excludeCompanyHolidaysFromAbsence: checked,
              })
            }
          />
          <ToggleRow
            id="hol-sync"
            label="Auto-prepare next year Sri Lankan holiday draft"
            description="Preload gazetted Poya and festival dates each Q4 for HR review."
            checked={holidayPolicy.autoSyncAnnualCalendar}
            onChange={(checked) =>
              onChange({ ...holidayPolicy, autoSyncAnnualCalendar: checked })
            }
          />
        </div>

        <div className="flex justify-end border-t border-line pt-4">
          <Button type="button" onClick={() => onSave("Holiday settings")}>
            Save holiday rules
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function PayrollConfigSection({
  config,
  onChange,
  onSave,
}: {
  config: PayrollConfigSettings
  onChange: (next: PayrollConfigSettings) => void
  onSave: (sectionLabel: string) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-navy-900">Payroll configuration</CardTitle>
        <CardDescription>
          Pay cycle schedule, Sri Lankan EPF/ETF contribution rates, and
          attendance-linked deductions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <FormGrid>
          <Field label="Pay cycle" htmlFor="pay-cycle">
            <NativeSelect
              id="pay-cycle"
              value={config.payCycle}
              onChange={(e) =>
                onChange({
                  ...config,
                  payCycle: e.target.value as "Monthly" | "Bi-weekly",
                })
              }
            >
              <option value="Monthly">Monthly</option>
              <option value="Bi-weekly">Bi-weekly</option>
            </NativeSelect>
          </Field>
          <Field label="Pay day of month" htmlFor="pay-day">
            <Input
              id="pay-day"
              type="number"
              min={1}
              max={31}
              value={config.payDayOfMonth}
              onChange={(e) =>
                onChange({
                  ...config,
                  payDayOfMonth: Number(e.target.value) || 28,
                })
              }
            />
          </Field>
          <Field label="Employee EPF (%)" htmlFor="pay-epf-emp">
            <Input
              id="pay-epf-emp"
              type="number"
              min={0}
              max={20}
              value={config.epfEmployeeRate}
              onChange={(e) =>
                onChange({
                  ...config,
                  epfEmployeeRate: Number(e.target.value) || 0,
                })
              }
            />
          </Field>
          <Field label="Employer EPF (%)" htmlFor="pay-epf-er">
            <Input
              id="pay-epf-er"
              type="number"
              min={0}
              max={25}
              value={config.epfEmployerRate}
              onChange={(e) =>
                onChange({
                  ...config,
                  epfEmployerRate: Number(e.target.value) || 0,
                })
              }
            />
          </Field>
          <Field label="Employer ETF (%)" htmlFor="pay-etf">
            <Input
              id="pay-etf"
              type="number"
              min={0}
              max={10}
              value={config.etfEmployerRate}
              onChange={(e) =>
                onChange({
                  ...config,
                  etfEmployerRate: Number(e.target.value) || 0,
                })
              }
            />
          </Field>
          <Field label="Payroll currency" htmlFor="pay-curr">
            <Input id="pay-curr" value={config.currency} disabled />
          </Field>
        </FormGrid>

        <div className="space-y-2.5">
          <ToggleRow
            id="pay-nopay"
            label="Auto-deduct approved No-Pay leave"
            description="Apply pro-rata basic salary deductions for unexcused or no-pay days."
            checked={config.autoDeductNoPayLeave}
            onChange={(checked) =>
              onChange({ ...config, autoDeductNoPayLeave: checked })
            }
          />
          <ToggleRow
            id="pay-att-adj"
            label="Include attendance-based adjustments"
            description="Sync verified late/absence adjustments (excluding holidays) into monthly runs."
            checked={config.includeAttendanceAdjustments}
            onChange={(checked) =>
              onChange({ ...config, includeAttendanceAdjustments: checked })
            }
          />
          <ToggleRow
            id="pay-history"
            label="Retain payroll history after employee deactivation"
            description="Enforced audit invariant: historical payslips and runs are never deleted."
            checked={config.retainHistoryOnDeactivation}
            disabled
            onChange={() => {}}
          />
        </div>

        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0 text-emerald" aria-hidden />
          Mock configuration only — no live payroll or statutory filing is
          executed.
        </p>

        <div className="flex justify-end border-t border-line pt-4">
          <Button
            type="button"
            onClick={() => onSave("Payroll configuration")}
          >
            Save payroll config
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
