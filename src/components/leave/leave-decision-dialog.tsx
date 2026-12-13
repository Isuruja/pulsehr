"use client"

import { useState } from "react"
import { ModalDialog } from "@/components/employees/employee-modal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import type { LeaveRequestItem } from "@/lib/leave/types"

export function LeaveDecisionDialog({
  request,
  decision,
  onClose,
  onConfirm,
}: {
  request: LeaveRequestItem | null
  decision: "Approved" | "Rejected" | null
  onClose: () => void
  onConfirm: (
    requestId: string,
    decision: "Approved" | "Rejected",
    note: string
  ) => Promise<string | null>
}) {
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const open = Boolean(request && decision)

  const handleClose = () => {
    if (isSubmitting) return
    setNote("")
    setError(null)
    onClose()
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!request || !decision) return

    if (decision === "Rejected" && !note.trim()) {
      setError("Please enter a brief reason for rejecting this request.")
      return
    }

    setIsSubmitting(true)
    setError(null)
    const serverError = await onConfirm(request.id, decision, note.trim())
    setIsSubmitting(false)

    if (serverError) {
      setError(serverError)
      return
    }

    setNote("")
    setError(null)
    onClose()
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={
        decision === "Approved"
          ? "Approve leave request"
          : "Reject leave request"
      }
      description={
        request
          ? `${request.employeeName} · ${request.department}`
          : undefined
      }
      maxWidthClassName="max-w-md"
    >
      {request && decision ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="rounded-lg border border-line bg-canvas p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-navy-900">
                {request.leaveType}
              </span>
              <Badge variant="secondary">
                {request.daysCount}{" "}
                {request.daysCount === 1 ? "day" : "days"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {request.startDate} to {request.endDate}
            </p>
            <p className="mt-2 text-xs text-foreground">{request.reason}</p>
          </div>

          <Field
            label={
              decision === "Rejected"
                ? "Rejection reason (required)"
                : "Reviewer note (optional)"
            }
            htmlFor="decision-note"
          >
            <Textarea
              id="decision-note"
              rows={3}
              placeholder={
                decision === "Rejected"
                  ? "Explain why this request cannot be approved..."
                  : "Optional note for the employee..."
              }
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                setError(null)
              }}
              disabled={isSubmitting}
            />
          </Field>

          {error ? (
            <p className="text-sm font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={decision === "Rejected" ? "destructive" : "default"}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? "Saving..."
                : decision === "Approved"
                ? "Confirm approval"
                : "Confirm rejection"}
            </Button>
          </div>
        </form>
      ) : null}
    </ModalDialog>
  )
}
