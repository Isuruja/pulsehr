"use server"

import { requireApiAuth, requireCapability } from "@/lib/auth/server"
import { toActionError, type ActionResult } from "@/lib/auth/action-result"

export async function updateOwnProfileAction(input: {
  fullName: string
  notificationPreferences?: Record<string, boolean>
}): Promise<ActionResult<{ fullName: string }>> {
  try {
    const { user, supabase } = await requireApiAuth()
    const fullName = input.fullName.trim()

    if (!fullName) {
      return { ok: false, error: "Full name cannot be empty.", status: 400 }
    }

    const payload: {
      full_name: string
      notification_preferences?: Record<string, boolean>
    } = { full_name: fullName }

    if (input.notificationPreferences) {
      payload.notification_preferences = input.notificationPreferences
    }

    const { error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", user.id)

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    return { ok: true, data: { fullName } }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateCompanySettingsAction(input: {
  id: string
  companyName: string
  legalName: string
  timezone: string
  primaryLocation: string
  supportEmail?: string | null
  supportPhone?: string | null
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, supabase } = await requireCapability("settings:company")

    const { error } = await supabase
      .from("company_settings")
      .update({
        company_name: input.companyName.trim(),
        legal_name: input.legalName.trim(),
        timezone: input.timezone.trim(),
        primary_location: input.primaryLocation.trim(),
        support_email: input.supportEmail?.trim() || null,
        support_phone: input.supportPhone?.trim() || null,
        updated_by: user.id,
      })
      .eq("id", input.id)

    if (error) {
      return { ok: false, error: error.message, status: 403 }
    }

    return { ok: true, data: { id: input.id } }
  } catch (err) {
    return toActionError(err)
  }
}
