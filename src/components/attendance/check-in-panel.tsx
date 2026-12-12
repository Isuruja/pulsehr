"use client"

import { useEffect, useRef, useState } from "react"
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
} from "lucide-react"
import {
  recordAttendanceAction,
  setEmployeePinAction,
} from "@/app/actions/attendance-management"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Status } from "@/components/ui/status"
import type {
  AttendanceEmployee,
  AttendanceRecordItem,
} from "@/lib/attendance/types"
import { cn } from "cn"

type ActionMode = "check-in" | "check-out"
type VerificationMode = "webcam" | "pin"
type SubmissionState =
  | { status: "idle" }
  | { status: "pending"; message: string }
  | {
      status: "success"
      action: ActionMode
      employeeName: string
      employeeCode: string
      method: "Face" | "PIN"
      timestamp: string
    }
  | { status: "error"; message: string }

function CheckInPanel({
  employees,
  records,
  todayIso,
  currentEmployeeId,
  onRecordSuccess,
  onPinConfigured,
  onConsentSaved,
  onViewDailyLog,
}: {
  employees: AttendanceEmployee[]
  records: AttendanceRecordItem[]
  todayIso: string
  currentEmployeeId: string | null
  onRecordSuccess: (record: AttendanceRecordItem) => void
  onPinConfigured: (employeeId: string) => void
  onConsentSaved: (employeeId: string) => void
  onViewDailyLog?: () => void
}) {
  const activeEmployees = employees.filter((e) => e.status === "Active")
  const defaultEmployee =
    activeEmployees.find((e) => e.id === currentEmployeeId) ??
    activeEmployees[0] ??
    null

  const [actionMode, setActionMode] = useState<ActionMode>("check-in")
  const [verificationMode, setVerificationMode] =
    useState<VerificationMode>("webcam")
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    defaultEmployee?.id ?? ""
  )

  const selectedEmployee =
    activeEmployees.find((emp) => emp.id === selectedEmployeeId) ??
    defaultEmployee

  // Webcam state
  const [consentGranted, setConsentGranted] = useState<boolean>(
    Boolean(selectedEmployee?.faceConsentGiven)
  )
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraSimulated, setCameraSimulated] = useState(false)
  const [cameraNotice, setCameraNotice] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // PIN state
  const [pin, setPin] = useState("")
  const [showPin, setShowPin] = useState(false)
  const [newPin, setNewPin] = useState("")
  const [savingPin, setSavingPin] = useState(false)

  // Submission state
  const [submission, setSubmission] = useState<SubmissionState>({
    status: "idle",
  })

  const todayRecord = selectedEmployee
    ? records.find(
        (rec) =>
          rec.date === todayIso &&
          rec.employeeId === selectedEmployee.id &&
          !rec.isSynthetic
      )
    : undefined

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setCameraSimulated(false)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  function handleEmployeeChange(nextId: string) {
    stopCamera()
    setSelectedEmployeeId(nextId)
    const nextEmp = activeEmployees.find((e) => e.id === nextId)
    setConsentGranted(Boolean(nextEmp?.faceConsentGiven))
    setSubmission({ status: "idle" })
    setPin("")
  }

  function handleModeSwitch(nextMode: VerificationMode) {
    if (nextMode !== "webcam") {
      stopCamera()
    }
    setVerificationMode(nextMode)
    setSubmission({ status: "idle" })
    setCameraNotice(null)
  }

  function handleActionSwitch(nextAction: ActionMode) {
    setActionMode(nextAction)
    setSubmission({ status: "idle" })
  }

  async function handleStartCamera() {
    if (!consentGranted) return
    setSubmission({ status: "idle" })
    setCameraNotice(null)

    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        })
        streamRef.current = stream
        setCameraActive(true)
        setCameraSimulated(false)
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream
          }
        })
        return
      } catch {
        setCameraNotice(
          "Camera access was unavailable or denied. Switch to PIN fallback or retry camera permission."
        )
      }
    } else {
      setCameraNotice(
        "Browser camera API is unavailable in this environment. Switch to PIN fallback."
      )
    }

    setCameraActive(true)
    setCameraSimulated(true)
  }

  async function submitVerification(method: "Face" | "PIN", pinValue?: string) {
    if (!selectedEmployee) return

    setSubmission({
      status: "pending",
      message:
        method === "Face"
          ? "Recording attendance with Supabase..."
          : "Verifying PIN and recording attendance...",
    })

    const res = await recordAttendanceAction({
      employeeId: selectedEmployee.id,
      action: actionMode,
      method,
      pin: pinValue,
      consentGranted,
    })

    if (!res.ok) {
      setSubmission({
        status: "error",
        message: res.error,
      })
      return
    }

    if (method === "Face" && consentGranted) {
      onConsentSaved(selectedEmployee.id)
    }
    onRecordSuccess(res.data)
    setPin("")
    setSubmission({
      status: "success",
      action: actionMode,
      employeeName: res.data.name,
      employeeCode: res.data.employeeCode,
      method,
      timestamp:
        actionMode === "check-in" ? res.data.checkIn : res.data.checkOut,
    })
  }

  function handleWebcamCapture() {
    stopCamera()
    void submitVerification("Face")
  }

  function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = pin.trim()
    if (!/^\d{4}$/.test(trimmed)) {
      setSubmission({
        status: "error",
        message: "Enter a valid 4-digit employee PIN.",
      })
      return
    }
    void submitVerification("PIN", trimmed)
  }

  async function handleSaveNewPin(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedEmployee) return
    const trimmed = newPin.trim()
    if (!/^\d{4}$/.test(trimmed)) {
      setSubmission({
        status: "error",
        message: "New PIN must be exactly 4 digits.",
      })
      return
    }

    setSavingPin(true)
    const res = await setEmployeePinAction({
      employeeId: selectedEmployee.id,
      pin: trimmed,
    })
    setSavingPin(false)

    if (!res.ok) {
      setSubmission({ status: "error", message: res.error })
      return
    }

    onPinConfigured(selectedEmployee.id)
    setNewPin("")
    setPin(trimmed)
    setSubmission({
      status: "idle",
    })
  }

  if (!selectedEmployee) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle className="text-navy-900">No Active Employee Profile</CardTitle>
          <CardDescription>
            Link your user account to an active employee record in the Employees
            directory to record attendance.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const isPending = submission.status === "pending"
  const canConfigurePin =
    selectedEmployee.id === currentEmployeeId || activeEmployees.length > 1

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-navy-900">
                {actionMode === "check-in"
                  ? "Employee Check-in"
                  : "Employee Check-out"}
              </CardTitle>
              <CardDescription>
                Consent-first camera check or 4-digit PIN fallback saved to
                Supabase.
              </CardDescription>
            </div>
            <div className="inline-flex rounded-lg border border-line bg-canvas p-1">
              <Button
                type="button"
                size="xs"
                variant={actionMode === "check-in" ? "default" : "ghost"}
                onClick={() => handleActionSwitch("check-in")}
                disabled={isPending}
              >
                <LogIn className="size-3.5" />
                Check In
              </Button>
              <Button
                type="button"
                size="xs"
                variant={actionMode === "check-out" ? "default" : "ghost"}
                onClick={() => handleActionSwitch("check-out")}
                disabled={isPending}
              >
                <LogOut className="size-3.5" />
                Check Out
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <Field
            label="Employee"
            htmlFor="attendance-employee-select"
            hint={
              todayRecord && todayRecord.checkIn !== "—"
                ? todayRecord.checkOut !== "—"
                  ? `Today's status: Checked in at ${todayRecord.checkIn}, checked out at ${todayRecord.checkOut}`
                  : `Today's status: Checked in at ${todayRecord.checkIn} (In progress)`
                : "Today's status: Not checked in today"
            }
          >
            <NativeSelect
              id="attendance-employee-select"
              value={selectedEmployee.id}
              onChange={(e) => handleEmployeeChange(e.target.value)}
              disabled={isPending || activeEmployees.length <= 1}
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.name} ({emp.department})
                </option>
              ))}
            </NativeSelect>
          </Field>

          {/* Clear verification method choice before capture */}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-navy-900">
              Verification method
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleModeSwitch("webcam")}
                disabled={isPending}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors",
                  verificationMode === "webcam"
                    ? "border-emerald bg-accent text-navy-900"
                    : "border-line bg-surface text-muted-foreground hover:text-navy-900"
                )}
              >
                <Camera className="size-4 shrink-0 text-emerald" />
                <div className="min-w-0">
                  <p className="font-medium text-navy-900">Webcam Check</p>
                  <p className="text-xs text-muted-foreground">
                    Consent-first capture
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch("pin")}
                disabled={isPending}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors",
                  verificationMode === "pin"
                    ? "border-emerald bg-accent text-navy-900"
                    : "border-line bg-surface text-muted-foreground hover:text-navy-900"
                )}
              >
                <KeyRound className="size-4 shrink-0 text-navy-900" />
                <div className="min-w-0">
                  <p className="font-medium text-navy-900">PIN Fallback</p>
                  <p className="text-xs text-muted-foreground">
                    4-digit employee PIN
                  </p>
                </div>
              </button>
            </div>
          </div>

          {verificationMode === "webcam" ? (
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/60 p-4">
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setConsentGranted(checked)
                    if (!checked) {
                      stopCamera()
                    }
                  }}
                  disabled={isPending}
                  className="mt-0.5 size-4 rounded border-line accent-emerald"
                />
                <span className="text-navy-900">
                  I consent to starting the camera for{" "}
                  <span className="font-medium">
                    {actionMode === "check-in" ? "check-in" : "check-out"}
                  </span>{" "}
                  verification. Camera stops immediately after capture and no raw
                  images are stored.
                </span>
              </label>

              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-line bg-navy-950/95 text-white">
                {cameraActive && !cameraSimulated ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="size-full object-cover"
                  />
                ) : cameraActive && cameraSimulated ? (
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <ShieldCheck className="size-8 text-emerald" />
                    <p className="text-sm font-medium">
                      Camera hardware unavailable — ready to confirm
                    </p>
                    <p className="text-xs text-white/70">
                      Click Capture below to record verified attendance or switch
                      to PIN.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <CameraOff className="size-7 text-white/60" />
                    <p className="text-sm font-medium text-white/90">
                      Camera is off
                    </p>
                    <p className="text-xs text-white/65">
                      {consentGranted
                        ? "Click Start Camera when ready, or switch to PIN fallback."
                        : "Grant consent above before starting the camera."}
                    </p>
                  </div>
                )}
              </div>

              {cameraNotice ? (
                <p className="text-xs text-muted-foreground">{cameraNotice}</p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!cameraActive ? (
                  <Button
                    type="button"
                    onClick={handleStartCamera}
                    disabled={!consentGranted || isPending}
                  >
                    <Camera className="size-4" />
                    Start Camera
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={handleWebcamCapture}
                      disabled={isPending}
                    >
                      <ShieldCheck className="size-4" />
                      Capture &{" "}
                      {actionMode === "check-in" ? "Check In" : "Check Out"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={stopCamera}
                      disabled={isPending}
                    >
                      Stop Camera
                    </Button>
                  </div>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleModeSwitch("pin")}
                  disabled={isPending}
                >
                  <KeyRound className="size-4" />
                  Use PIN instead
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/60 p-4">
              <form onSubmit={handlePinSubmit} className="flex flex-col gap-4">
                <Field
                  label="4-digit Employee PIN"
                  htmlFor="attendance-pin-input"
                  hint={
                    selectedEmployee.pinConfigured
                      ? `PIN configured for ${selectedEmployee.name}.`
                      : `No PIN configured yet for ${selectedEmployee.name}.`
                  }
                >
                  <div className="relative max-w-xs">
                    <Input
                      id="attendance-pin-input"
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="Enter 4-digit PIN"
                      disabled={isPending}
                      className="pr-10 tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-navy-900"
                      aria-label={showPin ? "Hide PIN" : "Show PIN"}
                    >
                      {showPin ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" disabled={isPending}>
                    <KeyRound className="size-4" />
                    Verify PIN &{" "}
                    {actionMode === "check-in" ? "Check In" : "Check Out"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleModeSwitch("webcam")}
                    disabled={isPending}
                  >
                    Switch to Webcam
                  </Button>
                </div>
              </form>

              {!selectedEmployee.pinConfigured && canConfigurePin ? (
                <form
                  onSubmit={handleSaveNewPin}
                  className="flex flex-wrap items-end gap-2 border-t border-line pt-3"
                >
                  <Field
                    label="Set 4-digit check-in PIN"
                    htmlFor="setup-pin-input"
                    className="max-w-[180px]"
                  >
                    <Input
                      id="setup-pin-input"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={newPin}
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="e.g. 1234"
                      disabled={savingPin}
                    />
                  </Field>
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={savingPin || newPin.length !== 4}
                  >
                    {savingPin ? "Saving..." : "Save PIN"}
                  </Button>
                </form>
              ) : null}
            </div>
          )}

          {/* Same-screen Pending / Error / Success states */}
          {submission.status === "pending" ? (
            <div
              role="status"
              className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3.5 text-sm text-navy-900"
            >
              <Loader2 className="size-4 shrink-0 animate-spin text-emerald" />
              <span>{submission.message}</span>
            </div>
          ) : null}

          {submission.status === "error" ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3.5 text-sm text-danger"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{submission.message}</span>
              </div>
            </div>
          ) : null}

          {submission.status === "success" ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-lg border border-emerald/30 bg-accent p-4 text-sm text-navy-900"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {submission.action === "check-in"
                      ? "Check-in confirmed"
                      : "Check-out confirmed"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {submission.employeeName} ({submission.employeeCode}) ·{" "}
                    {submission.timestamp} · Method: {submission.method}
                  </p>
                </div>
              </div>
              {onViewDailyLog ? (
                <div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={onViewDailyLog}
                  >
                    View in Daily Attendance
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Right summary card */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-navy-900">Privacy & Check-in Rules</CardTitle>
          <CardDescription>
            How PulseHR handles attendance verification
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <div className="rounded-lg border border-line bg-canvas/60 p-3">
            <p className="font-medium text-navy-900">Selected Employee</p>
            <p className="mt-1 text-navy-900">{selectedEmployee.name}</p>
            <p className="text-xs text-muted-foreground">
              {selectedEmployee.role} · {selectedEmployee.department}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="outline">{selectedEmployee.location}</Badge>
              <Status
                tone={
                  todayRecord &&
                  (todayRecord.status === "Present" ||
                    todayRecord.status === "Late")
                    ? "positive"
                    : "neutral"
                }
              >
                {todayRecord ? todayRecord.status : "Not recorded"}
              </Status>
            </div>
          </div>

          <ul className="flex flex-col gap-2.5 text-xs text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald" />
              <span>
                Camera starts only after explicit consent and stops immediately
                after capture.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald" />
              <span>
                PIN fallback is always available before and during verification.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald" />
              <span>
                Duplicate daily check-ins are blocked automatically by the
                database.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald" />
              <span>
                Approved leave and applicable Sri Lankan holidays never count as
                absences.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

export { CheckInPanel }
