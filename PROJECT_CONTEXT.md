# PulseHR

HR and workforce system. Sri Lankan holiday calendar is part of absence rules. Docs only until Next.js setup is done.

## Stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Recharts, Supabase Auth, PostgreSQL.

## Roles

| Role | May do |
| --- | --- |
| Admin | Employees, roles, system permissions |
| HR Manager | Employees, only within assigned permissions |
| Employee | Own profile, attendance, leave. Cannot manage other employees |

Hide UI that a role cannot use. Enforce the same rules on the server.

## Modules

- Employee records
- Check-in: webcam face verification, PIN fallback
- Attendance review
- Holidays: Sri Lankan public holidays, Poya days, festivals, company holidays
- Leave
- Payroll and salary
- Reports, analytics, settings

Holiday dates are excluded from applicable absence calculations.

## Invariants

- Deactivate people and policies. Do not hard-delete them.
- Keep attendance, leave, and payroll history after deactivation or later edits.
- Show attendance success only after the server confirms the row was stored.
- Face check-in: explicit consent, camera on only for that attempt, no raw video retention, store the minimum biometric data required, PIN always available.
- Do not put face images or embeddings in logs, analytics, or reports.
