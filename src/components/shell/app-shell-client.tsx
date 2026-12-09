"use client"

import { useEffect, useId, useRef, useState } from "react"
import type { AuthenticatedUser } from "@/lib/auth/roles"
import { SidebarNav } from "@/components/shell/sidebar-nav"
import { TopBar } from "@/components/shell/top-bar"

function AppShellClient({
  user,
  children,
}: {
  user: AuthenticatedUser
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const navId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    const onChange = () => {
      if (media.matches) setOpen(false)
    }
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  return (
    <div className="flex min-h-svh bg-canvas">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 md:flex">
        <SidebarNav user={user} />
      </aside>

      <dialog
        ref={dialogRef}
        id={navId}
        className="nav-sheet"
        aria-label="Navigation"
        onClose={() => setOpen(false)}
      >
        <div className="flex h-full">
          <div className="flex h-full w-64 max-w-[80vw] flex-col shadow-card">
            <SidebarNav user={user} onNavigate={() => setOpen(false)} showClose />
          </div>
          <button
            type="button"
            className="h-full min-w-0 flex-1"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          user={user}
          open={open}
          navId={navId}
          onOpenNav={() => setOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}

export { AppShellClient }
