import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Activity, CalendarCheck, CalendarDays, ShieldCheck } from "lucide-react"
import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = {
  title: "Sign in · PulseHR",
  description: "Sign in to PulseHR workforce and attendance management.",
}

const highlights = [
  {
    icon: ShieldCheck,
    title: "Role-based access",
    detail: "Scoped views for Admins, HR Managers, and Employees.",
  },
  {
    icon: CalendarCheck,
    title: "Consent-first attendance",
    detail: "Verified check-in with an always-available PIN fallback.",
  },
  {
    icon: CalendarDays,
    title: "Sri Lankan holiday rules",
    detail: "Public holidays and Poya days excluded from absence counts.",
  },
] as const

async function LoginFormWithParams({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const params = await searchParams
  return <LoginForm nextPath={params.next} initialError={params.error} />
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-navy-950 p-10 text-white lg:flex">
        <Link
          href="/login"
          className="inline-flex w-fit items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
            <Activity className="size-5 text-emerald" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-lg font-semibold leading-none tracking-tight">
              PulseHR
            </span>
            <span className="mt-1 text-xs font-normal leading-none text-white/60">
              Workforce Suite
            </span>
          </div>
        </Link>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <p className="text-xs font-medium tracking-wider text-emerald uppercase">
              HR &amp; Workforce Management
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Attendance, leave, and payroll in one calm workspace.
            </h1>
            <p className="text-sm leading-relaxed text-white/70">
              Built for HR teams and employees to track daily check-ins, manage
              leave approvals, and preserve accurate workforce history.
            </p>
          </div>

          <ul className="space-y-4 border-t border-sidebar-border pt-6">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                    <Icon className="size-4 text-emerald" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {item.title}
                    </p>
                    <p className="text-xs leading-relaxed text-white/65">
                      {item.detail}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="text-xs text-white/50">
          PulseHR · Internal workforce portal
        </p>
      </aside>

      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link
              href="/login"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-navy-950">
                <Activity className="size-4 text-emerald" aria-hidden />
              </span>
              <div className="flex flex-col">
                <span className="text-base font-semibold leading-none tracking-tight text-navy-900">
                  PulseHR
                </span>
                <span className="mt-0.5 text-[11px] font-normal leading-none text-muted-foreground">
                  Workforce Suite
                </span>
              </div>
            </Link>
          </div>

          <Suspense fallback={<LoginForm />}>
            <LoginFormWithParams searchParams={searchParams} />
          </Suspense>

          <p className="text-center text-xs text-muted-foreground">
            Need account access? Contact your HR Administrator to provision your
            work credentials.
          </p>
        </div>
      </main>
    </div>
  )
}
