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

## Later

- [ ] Supabase Auth, PostgreSQL, and server-side role checks
- [ ] Admin, HR Manager, Employee access
- [ ] Employees: create and edit, deactivate, keep history
- [ ] Check-in: face verification, PIN fallback, success only after server confirm
- [ ] Attendance management
- [ ] Holiday calendar and absence exclusion
- [ ] Leave
- [ ] Payroll and salary
- [ ] Reports, analytics, settings
