"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { Activity, Bell, Check, ChevronDown, LogOut, Menu, Settings, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "cn"
import {
  canAccessRoute,
  getDefaultRouteForRole,
  type AuthenticatedUser,
} from "@/lib/auth/roles"
import { logoutAction } from "@/app/actions/auth"

interface NotificationItem {
  id: string
  title: string
  detail: string
  time: string
  unread: boolean
}

const initialNotifications: NotificationItem[] = [
  {
    id: "n1",
    title: "3 leave requests pending",
    detail: "Annual and medical leave awaiting HR review.",
    time: "12m ago",
    unread: true,
  },
  {
    id: "n2",
    title: "Late arrivals threshold",
    detail: "16 employees checked in after 09:00 AM today.",
    time: "48m ago",
    unread: true,
  },
  {
    id: "n3",
    title: "Upcoming Poya holiday",
    detail: "Unduvap Full Moon Poya Day is excluded from absence rules.",
    time: "2h ago",
    unread: false,
  },
]

function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "PH"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function TopBar({
  user,
  open,
  navId,
  onOpenNav,
}: {
  user: AuthenticatedUser
  open: boolean
  navId: string
  onOpenNav: () => void
}) {
  const [menuOpen, setMenuOpen] = useState<"notifications" | "profile" | null>(null)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [isLoggingOut, startLogout] = useTransition()
  const containerRef = useRef<HTMLDivElement>(null)

  const homeHref = getDefaultRouteForRole(user.role)
  const canViewEmployees = canAccessRoute(user, "/employees")
  const initials = getInitials(user.fullName)

  const unreadCount = notifications.filter((n) => n.unread).length

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setMenuOpen(null)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(null)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  const markAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })))
  }

  const markOneRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    )
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-sidebar-border bg-navy-950 px-4 text-white sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/10 hover:text-white md:hidden"
          aria-expanded={open}
          aria-controls={navId}
          onClick={onOpenNav}
        >
          <Menu />
          <span className="sr-only">Open navigation</span>
        </Button>

        <Link
          href={homeHref}
          className="flex items-center gap-2 rounded-lg md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <Activity className="size-4 text-emerald" aria-hidden />
          <span className="text-sm font-semibold tracking-tight">PulseHR</span>
        </Link>

        <div className="hidden items-center gap-2 text-sm md:flex">
          <span className="font-medium text-white">Workforce Overview</span>
          <span className="text-white/40" aria-hidden>
            /
          </span>
          <span className="text-white/70">Sun, Dec 6, 2026</span>
        </div>
      </div>

      <div ref={containerRef} className="relative flex items-center gap-2">
        <button
          type="button"
          aria-label={`Notifications (${unreadCount} unread)`}
          aria-expanded={menuOpen === "notifications"}
          onClick={() =>
            setMenuOpen((prev) => (prev === "notifications" ? null : "notifications"))
          }
          className="relative inline-flex size-9 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <Bell className="size-4" aria-hidden />
          {unreadCount > 0 ? (
            <span
              className="absolute top-2 right-2 size-2 rounded-full bg-emerald ring-2 ring-navy-950"
              aria-hidden
            />
          ) : null}
        </button>

        <button
          type="button"
          aria-label="Open profile menu"
          aria-expanded={menuOpen === "profile"}
          onClick={() =>
            setMenuOpen((prev) => (prev === "profile" ? null : "profile"))
          }
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald/20 text-xs font-semibold text-emerald ring-1 ring-emerald/40">
            {initials}
          </span>
          <span className="hidden flex-col sm:flex">
            <span className="text-xs font-medium leading-tight text-white">
              {user.fullName}
            </span>
            <span className="text-[11px] leading-tight text-white/65">
              {user.role}
            </span>
          </span>
          <ChevronDown className="hidden size-3.5 text-white/60 sm:block" aria-hidden />
        </button>

        {menuOpen === "notifications" ? (
          <div
            role="dialog"
            aria-label="Notifications"
            className="absolute top-full right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-2 text-foreground shadow-card"
          >
            <div className="flex items-center justify-between border-b border-line px-2 py-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-navy-900">
                  Notifications
                </span>
                {unreadCount > 0 ? (
                  <Badge variant="secondary">{unreadCount} new</Badge>
                ) : null}
              </div>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald hover:text-emerald-hover"
                >
                  <Check className="size-3" aria-hidden />
                  Mark all read
                </button>
              ) : null}
            </div>
            <ul className="divide-y divide-line">
              {notifications.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => markOneRead(item.id)}
                    className={cn(
                      "flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-muted/60",
                      item.unread ? "bg-accent/40" : ""
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-navy-900">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.detail}</p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {menuOpen === "profile" ? (
          <div
            role="dialog"
            aria-label="Profile menu"
            className="absolute top-full right-0 mt-2 w-60 rounded-xl border border-line bg-surface p-2 text-foreground shadow-card"
          >
            <div className="border-b border-line px-2.5 py-2">
              <p className="text-sm font-semibold text-navy-900">
                {user.fullName}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              <div className="mt-2">
                <Badge>{user.role}</Badge>
              </div>
            </div>
            <div className="mt-1 flex flex-col gap-0.5">
              <Link
                href="/settings"
                onClick={() => setMenuOpen(null)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground hover:bg-muted"
              >
                <Settings className="size-4 text-muted-foreground" aria-hidden />
                Settings
              </Link>
              {canViewEmployees ? (
                <Link
                  href="/employees"
                  onClick={() => setMenuOpen(null)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground hover:bg-muted"
                >
                  <User className="size-4 text-muted-foreground" aria-hidden />
                  Employee directory
                </Link>
              ) : null}
            </div>
            <div className="mt-1 border-t border-line pt-1">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  startLogout(async () => {
                    await logoutAction()
                  })
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
              >
                <LogOut className="size-4 shrink-0" aria-hidden />
                <span>{isLoggingOut ? "Signing out…" : "Log out"}</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  )
}

export { TopBar }
