"use client"

import { useEffect, useRef } from "react"
import { X } from "lucide-react"
import { cn } from "cn"

interface ModalDialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  maxWidthClassName?: string
  children: React.ReactNode
}

/**
 * Shared accessible modal wrapper built on native <dialog> for consistent
 * keyboard dismissal, backdrop handling, and PulseHR surface styling.
 */
function ModalDialog({
  open,
  onClose,
  title,
  description,
  maxWidthClassName = "max-w-2xl",
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose()
        }
      }}
      aria-labelledby="modal-dialog-title"
      className={cn("modal-dialog", maxWidthClassName)}
    >
      {open ? (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-xl border border-line bg-surface text-foreground shadow-card">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2
                id="modal-dialog-title"
                className="text-base font-semibold text-navy-900"
              >
                {title}
              </h2>
              {description ? (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
              aria-label="Close dialog"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      ) : null}
    </dialog>
  )
}

export { ModalDialog }
