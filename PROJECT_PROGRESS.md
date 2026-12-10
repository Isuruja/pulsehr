# Progress

`[ ]` todo · `[-]` doing · `[x]` done. Do the first open item only.

## Now

- [x] Documentation: `PROJECT_CONTEXT.md`, `PROJECT_PROGRESS.md`, `PROMPTS.md`, `README.md`, `DESIGN.md`, `.cursor/rules/project.mdc`
- [x] Initial Next.js setup: App Router, TypeScript, Tailwind, shadcn/ui, Lucide React, Recharts. No product features in this step.
- [x] Main dashboard UI: responsive sidebar and top bar, KPI cards, attendance overview chart, recent attendance table, and quick actions (mock data, no Supabase/Auth yet).
- [x] Login page UI: responsive `/login` screen with email/password fields, show/hide password toggle, remember me, forgot password feedback, and mock login action.
- [x] Employee Management UI: `/employees` directory with search, department/role/status filters, add/edit forms, profile view, and activate/deactivate actions (mock data, no Supabase/Auth yet).
- [x] Attendance Management UI: `/attendance` workspace with consent-first webcam check-in/check-out, PIN fallback, daily attendance table, attendance history, status indicators, and date/employee filters (mock data, no real face recognition or Supabase/Auth yet).
- [x] Holiday Calendar UI: `/holidays` workspace with responsive monthly calendar, Sri Lankan public holidays, Poya days, festivals, company holidays, year selection, category/search filters, add/edit holiday forms, and activate/deactivate actions (mock data, no Supabase/Auth yet).
- [x] Leave Management UI: `/leave` workspace with role-appropriate UI for Admin, HR Manager, and Employee, leave balance display, leave request form (leave type selection, start/end dates with Sri Lankan holiday exclusion), pending requests with approve/reject/withdraw actions, employee leave history, and team leave balances (mock data, no Supabase/Auth yet).
- [x] Payroll Management UI: `/payroll` workspace with monthly payroll overview, employee salary table, basic salary, allowances and deductions, attendance-based adjustments, gross and net salary, payslip preview, and payroll history (mock data, no real salary calculations or Supabase/Auth yet).
- [x] Reports & Analytics UI: `/reports` workspace with attendance, employee, leave, and payroll reports, monthly statistics, Recharts visualizations, date range and department filters, and report export interface with CSV download and export history (mock data, no Supabase/Auth yet).
- [x] Settings UI: `/settings` workspace with role-appropriate sections for Admin, HR Manager, and Employee covering company information, profile settings, user and role settings, attendance settings, work schedules, holiday settings, payroll configuration, and notification preferences (mock data, no backend yet).
- [x] Supabase integration preparation: installed `@supabase/supabase-js` and `@supabase/ssr`, added `.env.example`, and created browser and server Supabase client utilities (`src/lib/supabase/env.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`) without Auth or database features yet.
- [x] PostgreSQL database design and Supabase migrations: installed Supabase CLI (`supabase`), created schema migrations in `supabase/migrations/` (`202612090001`–`202612090006`) for profiles and user roles, scoped HR permissions, work schedules, employees, consent-gated check-in credentials, Sri Lankan holidays, attendance records, leave policies/balances/requests, salary structures, payroll runs/records, immutable audit logs, and Row Level Security policies, pushed to the linked Supabase project, and verified all 16 tables (no real employee data inserted).
- [x] Supabase Auth, PostgreSQL profile verification, and server-side role checks: wired Supabase Auth login, logout, password reset, and Remember Me session handling into the existing `/login` UI and `TopBar`; added Next.js 16 `src/proxy.ts` and server-side guards (`src/lib/auth/roles.ts`, `src/lib/auth/server.ts`) verifying `supabase.auth.getUser()` and `profiles` + `hr_manager_permissions` in PostgreSQL; enforced protected routes, role-based redirects for Admin, HR Manager, and Employee, and role-filtered navigation in `AppShell` and `SidebarNav`.

## Later

- [x] Admin, HR Manager, Employee access (server-side authorization, Supabase RLS hardening, and workspace scoping): hardened Supabase RLS and PostgreSQL security triggers in `supabase/migrations/202612100001_harden_rls_and_account_security.sql` (preventing role self-escalation in `handle_new_user()`, scoping `profiles` and `work_schedules`, blocking unauthorized employee account linking/Admin tampering, preventing attendance tampering, and auditing role/status changes); added fail-closed capability/scope guards (`src/lib/auth/permissions.ts`, `src/lib/auth/server.ts`, `src/lib/auth/roles.ts`); protected sensitive Server Actions (`src/app/actions/account-management.ts`, `src/app/actions/employee-management.ts`, `src/app/actions/settings-management.ts`); scoped `SettingsWorkspace` and `Home` dashboard to verified server roles; and verified all three roles with `src/lib/auth/__tests__/authorization.test.ts`.
- [x] Employees: create and edit, deactivate, keep history: connected `/employees` (`src/app/employees/page.tsx`) and existing Employee Management UI components (`EmployeesDirectory`, `EmployeeFormDialog`, `EmployeeProfileDialog`, `EmployeeStatusDialog`) to Supabase via `src/lib/employees/queries.ts` and `src/app/actions/employee-management.ts`; implemented scoped CRUD, Admin-only role/account activation & deactivation (`profiles` + `employees`), HR Manager department/location & Admin-protection restrictions, and preserved attendance/leave/payroll history summaries.
- [ ] Check-in: face verification, PIN fallback, success only after server confirm
- [ ] Attendance management
- [ ] Holiday calendar and absence exclusion
- [ ] Leave
- [ ] Payroll and salary
- [ ] Reports, analytics, settings
