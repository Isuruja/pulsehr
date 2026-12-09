"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginAction, requestPasswordResetAction } from "@/app/login/actions"

type FormErrors = {
  email?: string
  password?: string
}

const INITIAL_ERROR_MESSAGES: Record<string, string> = {
  account_inactive:
    "Your account is currently inactive. Please contact your HR Administrator.",
  profile_missing:
    "Your user profile is not configured yet. Please contact your HR Administrator.",
  session_expired: "Your session expired. Please sign in again.",
}

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string | null
  initialError?: string | null
}) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [errors, setErrors] = useState<FormErrors>({})
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success" | "info"
    text: string
  } | null>(() => {
    if (initialError && INITIAL_ERROR_MESSAGES[initialError]) {
      return {
        type: "error",
        text: INITIAL_ERROR_MESSAGES[initialError],
      }
    }
    return null
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  const validate = () => {
    const nextErrors: FormErrors = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      nextErrors.email = "Work email is required."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address."
    }

    if (!password) {
      nextErrors.password = "Password is required."
    } else if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters."
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatusMessage(null)

    if (!validate()) {
      return
    }

    setIsSubmitting(true)

    try {
      const result = await loginAction({
        email,
        password,
        rememberMe,
        next: nextPath,
      })

      if (!result.ok) {
        setStatusMessage({
          type: "error",
          text: result.error,
        })
        setIsSubmitting(false)
        return
      }

      setStatusMessage({
        type: "success",
        text: `Signed in as ${result.role}. Opening your workspace…`,
      })
      router.replace(result.redirectTo)
      router.refresh()
    } catch {
      setStatusMessage({
        type: "error",
        text: "Unable to sign in right now. Please try again shortly.",
      })
      setIsSubmitting(false)
    }
  }

  const handleForgotPassword = async () => {
    setErrors({})
    setIsResetting(true)

    try {
      const result = await requestPasswordResetAction(email)
      if (!result.ok) {
        setStatusMessage({
          type: "error",
          text: result.error,
        })
      } else {
        setStatusMessage({
          type: "info",
          text: result.message,
        })
      }
    } catch {
      setStatusMessage({
        type: "error",
        text: "Unable to send a password reset email right now.",
      })
    } finally {
      setIsResetting(false)
    }
  }

  const busy = isSubmitting || isResetting

  return (
    <Card className="w-full">
      <CardHeader className="gap-1.5">
        <CardTitle className="text-2xl font-semibold tracking-tight text-navy-900">
          Sign in to PulseHR
        </CardTitle>
        <CardDescription>
          Enter your work credentials to access your workforce dashboard.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {statusMessage ? (
            <div
              role="status"
              className={
                statusMessage.type === "error"
                  ? "flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger/5 px-3 py-2.5 text-sm text-danger"
                  : statusMessage.type === "success"
                    ? "flex items-start gap-2.5 rounded-lg border border-emerald/25 bg-accent px-3 py-2.5 text-sm text-navy-900"
                    : "flex items-start gap-2.5 rounded-lg border border-line bg-muted/50 px-3 py-2.5 text-sm text-navy-900"
              }
            >
              {statusMessage.type === "error" ? (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
              )}
              <span>{statusMessage.text}</span>
            </div>
          ) : null}

          <Field
            label="Work email"
            htmlFor="login-email"
            error={errors.email}
          >
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="amaya@pulsehr.lk"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }))
                  }
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "login-email-message" : undefined}
                disabled={busy}
                className="h-10 pl-9"
              />
            </div>
          </Field>

          <Field
            label="Password"
            htmlFor="login-password"
            error={errors.password}
          >
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (errors.password) {
                    setErrors((prev) => ({ ...prev, password: undefined }))
                  }
                }}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "login-password-message" : undefined
                }
                disabled={busy}
                className="h-10 pr-10 pl-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                disabled={busy}
                className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald disabled:pointer-events-none disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <Label
              htmlFor="remember-me"
              className="cursor-pointer font-normal text-muted-foreground hover:text-navy-900"
            >
              <input
                id="remember-me"
                name="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={busy}
                className="size-4 rounded border border-line accent-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
              />
              <span>Remember me</span>
            </Label>

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={busy}
              className="text-sm font-medium text-emerald transition-colors hover:text-emerald-hover focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald disabled:pointer-events-none disabled:opacity-50"
            >
              {isResetting ? "Sending…" : "Forgot password?"}
            </button>
          </div>

          <Button
            type="submit"
            disabled={busy}
            className="mt-1 h-10 w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Signing in…
              </>
            ) : (
              "Log in"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-between gap-2 py-3 text-xs text-muted-foreground">
        <span>Supabase Auth · Protected session</span>
        <span>Role-based access</span>
      </CardFooter>
    </Card>
  )
}
