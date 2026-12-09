"use server"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { getSupabaseEnv } from "@/lib/supabase/env"
import { createClient } from "@/lib/supabase/server"
import { getPostLoginRedirect, type AppRole } from "@/lib/auth/roles"
import { fetchUserProfileContext } from "@/lib/auth/server"

export type LoginActionResult =
  | { ok: true; redirectTo: string; role: AppRole }
  | { ok: false; error: string }

export type ResetPasswordActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string }

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function mapAuthErrorMessage(error: {
  code?: string
  message?: string
  status?: number
}): string {
  const code = (error.code ?? "").toLowerCase()
  const message = (error.message ?? "").toLowerCase()

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials")
  ) {
    return "Incorrect work email or password. Please check your credentials and try again."
  }

  if (
    code === "email_not_confirmed" ||
    message.includes("email not confirmed")
  ) {
    return "Your email address is not confirmed yet. Please check your inbox or contact your HR Administrator."
  }

  if (
    code === "user_banned" ||
    message.includes("user is banned")
  ) {
    return "This account has been suspended. Please contact your HR Administrator."
  }

  if (
    error.status === 429 ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  ) {
    return "Too many sign-in attempts. Please wait a moment and try again."
  }

  return "Unable to sign in right now. Please try again shortly."
}

async function createAuthClient(rememberMe: boolean) {
  if (rememberMe) {
    return createClient()
  }

  const cookieStore = await cookies()
  const { url, anonKey } = getSupabaseEnv()

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Strip persistent expiry so the session ends when the browser closes.
            const sessionOptions = { ...options }
            delete sessionOptions.maxAge
            delete sessionOptions.expires
            cookieStore.set(name, value, sessionOptions)
          })
        } catch {
          // Safe to ignore when called outside mutable cookie contexts.
        }
      },
    },
  })
}

export async function loginAction(input: {
  email: string
  password: string
  rememberMe: boolean
  next?: string | null
}): Promise<LoginActionResult> {
  const email = input.email.trim().toLowerCase()
  const password = input.password

  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Enter a valid work email address." }
  }

  if (!password || password.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." }
  }

  const supabase = await createAuthClient(input.rememberMe)
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error || !data.user) {
    return {
      ok: false,
      error: mapAuthErrorMessage(error ?? {}),
    }
  }

  const profile = await fetchUserProfileContext(supabase, data.user.id)

  if (!profile) {
    await supabase.auth.signOut()
    return {
      ok: false,
      error:
        "Your user profile is not configured yet. Please contact your HR Administrator.",
    }
  }

  if (profile.status !== "Active") {
    await supabase.auth.signOut()
    return {
      ok: false,
      error:
        "Your account is currently inactive. Please contact your HR Administrator.",
    }
  }

  // Best-effort activity timestamp update
  await supabase
    .from("profiles")
    .update({ last_active_at: new Date().toISOString() })
    .eq("id", profile.id)

  const redirectTo = getPostLoginRedirect(profile, input.next)

  return {
    ok: true,
    redirectTo,
    role: profile.role,
  }
}

export async function requestPasswordResetAction(
  emailInput: string
): Promise<ResetPasswordActionResult> {
  const email = emailInput.trim().toLowerCase()

  if (!email || !EMAIL_REGEX.test(email)) {
    return {
      ok: false,
      error: "Enter your work email above first to receive a password reset link.",
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email)

  if (error) {
    if (error.status === 429) {
      return {
        ok: false,
        error: "Too many reset requests. Please wait a moment and try again.",
      }
    }
    return {
      ok: false,
      error: "Unable to send a password reset email right now. Please try again.",
    }
  }

  return {
    ok: true,
    message: `If an active account exists for ${email}, a password reset link has been sent.`,
  }
}
