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
import {
  attendanceEmployees,
  type DailyAttendanceEntry,
  TODAY_DATE,
} from "@/lib/mock-attendance"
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

function formatCurrentTime(): string {
  const now = new Date()
  return now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

function CheckInPanel({
  records,
  onRecordAttendance,
  onViewDailyLog,
}: {
  records: DailyAttendanceEntry[]
  onRecordAttendance: (params: {
    employeeCode: string
    action: ActionMode
    method: "Face" | "PIN"
    timestamp: string
  }) => { ok: true } | { ok: false; error: string }
  onViewDailyLog?: () => void
}) {
  const [actionMode, setActionMode] = useState<ActionMode>("check-in")
  const [verificationMode, setVerificationMode] =
    useState<VerificationMode>("webcam")
  const [selectedCode, setSelectedCode] = useState<string>(
    attendanceEmployees[7]?.employeeCode ?? attendanceEmployees[0].employeeCode
  )

  // Webcam state
  const [consentGranted, setConsentGranted] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraSimulated, setCameraSimulated] = useState(false)
  const [cameraNotice, setCameraNotice] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // PIN state
  const [pin, setPin] = useState("")
  const [showPin, setShowPin] = useState(false)

  // Submission state
  const [submission, setSubmission] = useState<SubmissionState>({
    status: "idle",
  })

  const selectedEmployee =
    attendanceEmployees.find((emp) => emp.employeeCode === selectedCode) ??
    attendanceEmployees[0]

  const todayRecord = records.find(
    (rec) => rec.date === TODAY_DATE && rec.employeeCode === selectedCode
  )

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
          "Camera access was unavailable or denied. Showing mock camera preview for UI testing, or switch to PIN."
        )
      }
    } else {
      setCameraNotice(
        "Browser camera API is unavailable. Showing mock camera preview for UI testing."
      )
    }

    setCameraActive(true)
    setCameraSimulated(true)
  }

  function submitVerification(method: "Face" | "PIN") {
    const timestamp = formatCurrentTime()
    setSubmission({
      status: "pending",
      message:
        method === "Face"
          ? "Confirming attendance record (mock verification)..."
          : "Verifying PIN and confirming attendance record...",
    })

    window.setTimeout(() => {
      const result = onRecordAttendance({
        employeeCode: selectedEmployee.employeeCode,
        action: actionMode,
        method,
        timestamp,
      })

      if (!result.ok) {
        setSubmission({
          status: "error",
          message: result.error,
        })
        return
      }

      setPin("")
      setSubmission({
        status: "success",
        action: actionMode,
        employeeName: selectedEmployee.name,
        employeeCode: selectedEmployee.employeeCode,
        method,
        timestamp,
      })
    }, 650)
  }

  function handleWebcamCapture() {
    stopCamera()
    submitVerification("Face")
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
    if (trimmed !== selectedEmployee.mockPin) {
      setSubmission({
        status: "error",
        message: `Incorrect PIN for ${selectedEmployee.name}. Check your 4-digit PIN and try again.`,
      })
      return
    }
    submitVerification("PIN")
  }

  const isPending = submission.status === "pending"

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
                Consent-first camera check or 4-digit PIN fallback (mock mode).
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
              value={selectedCode}
              onChange={(e) => {
                setSelectedCode(e.target.value)
                setSubmission({ status: "idle" })
              }}
              disabled={isPending}
            >
              {attendanceEmployees.map((emp) => (
                <option key={emp.employeeCode} value={emp.employeeCode}>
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
                  "flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                  verificationMode === "webcam"
                    ? "border-emerald bg-accent/60 text-navy-900"
                    : "border-line bg-surface text-muted-foreground hover:bg-canvas"
                )}
              >
                <Camera
                  className={cn(
                    "size-4 shrink-0",
                    verificationMode === "webcam"
                      ? "text-emerald"
                      : "text-muted-foreground"
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-navy-900">
                    Webcam Check
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Mock preview · No face recognition yet
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch("pin")}
                disabled={isPending}
                className={cn(
                  "flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                  verificationMode === "pin"
                    ? "border-emerald bg-accent/60 text-navy-900"
                    : "border-line bg-surface text-muted-foreground hover:bg-canvas"
                )}
              >
                <KeyRound
                  className={cn(
                    "size-4 shrink-0",
                    verificationMode === "pin"
                      ? "text-emerald"
                      : "text-muted-foreground"
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-navy-900">
                    PIN Fallback
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Always available · 4-digit PIN
                  </p>
                </div>
              </button>
            </div>
          </div>

          {verificationMode === "webcam" ? (
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/60 p-4">
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-navy-900">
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
                <span className="leading-snug">
                  I consent to starting the camera for this attendance attempt.
                  No raw video or face image is retained.
                </span>
              </label>

              <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-line bg-navy-950 text-white">
                {cameraActive ? (
                  cameraSimulated ? (
                    <div className="flex flex-col items-center gap-2 px-4 text-center">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-emerald/70 bg-white/5">
                        <Camera className="size-7 text-emerald" />
                      </div>
                      <p className="text-sm font-medium">
                        Simulated Camera Preview
                      </p>
                      <p className="max-w-xs text-xs text-white/70">
                        Ready for {selectedEmployee.name} (
                        {selectedEmployee.employeeCode}). Real face recognition
                        is not enabled yet.
                      </p>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="size-full object-cover"
                      />
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-navy-950/80 px-2.5 py-1 text-xs text-white">
                        <span className="size-2 rounded-full bg-emerald" />
                        Camera active (mock verification)
                      </span>
                    </>
                  )
                ) : (
                  <div className="flex flex-col items-center gap-2 px-4 text-center">
                    <CameraOff className="size-8 text-white/50" />
                    <p className="text-sm font-medium text-white/90">
                      Camera is off
                    </p>
                    <p className="max-w-xs text-xs text-white/60">
                      {consentGranted
                        ? "Click Start Camera below to preview, or use PIN Fallback."
                        : "Confirm consent above before starting the camera."}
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
            <form
              onSubmit={handlePinSubmit}
              className="flex flex-col gap-4 rounded-xl border border-line bg-canvas/60 p-4"
            >
              <Field
                label="4-digit Employee PIN"
                htmlFor="attendance-pin-input"
                hint={`Mock demo PIN for ${selectedEmployee.name}: ${selectedEmployee.mockPin}`}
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
                    {submission.timestamp} · Method: {submission.method} (Mock)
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
                No face images or biometric embeddings are stored in logs or
                reports.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-ink" />
              <span>
                Mock mode active: real face recognition is not implemented yet.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

export { CheckInPanel }
