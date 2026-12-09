"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Activity,
  Banknote,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  LayoutDashboard,
  Settings,
  Users,
  X,
} from "lucide-react"
import { cn } from "cn"
import {
  canAccessRoute,
  getDefaultRouteForRole,
  type AuthenticatedUser,
} from "@/lib/auth/roles"

export const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/holidays", label: "Holidays", icon: CalendarDays },
  { href: "/leave", label: "Leave", icon: CalendarOff },
  { href: "/payroll", label: "Payroll", icon: Banknote },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const

function SidebarNav({
  user,
  onNavigate,
  showClose = false,
}: {
  user: AuthenticatedUser
  onNavigate?: () => void
  showClose?: boolean
}) {
  const pathname = usePathname()
  const homeHref = getDefaultRouteForRole(user.role)
  const visibleNavItems = navItems.filter((item) =>
    canAccessRoute(user, item.href)
  )

  return (
    <div className="flex h-full w-full flex-col bg-navy-950 text-white">
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
        <Link
          href={homeHref}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-white/10">
            <Activity className="size-4 text-emerald" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-base font-semibold leading-none tracking-tight">
              PulseHR
            </span>
            <span className="mt-0.5 text-[11px] font-normal leading-none text-white/60">
              Workforce Suite
            </span>
          </div>
        </Link>
        {showClose ? (
          <button
            type="button"
            onClick={onNavigate}
            className="inline-flex size-8 items-center justify-center rounded-lg text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
          >
            <X className="size-4" />
            <span className="sr-only">Close navigation</span>
          </button>
        ) : null}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="flex flex-col gap-1">
          {visibleNavItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-white/80 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border px-4 py-3 text-xs text-white/60">
        <p className="font-medium text-white/80">Colombo HQ</p>
        <p className="mt-0.5">248 active staff</p>
      </div>
    </div>
  )
}

export { SidebarNav }
