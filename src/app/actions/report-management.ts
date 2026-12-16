"use server"

import { toActionError, type ActionResult } from "@/lib/auth/action-result"
import { requireCapability } from "@/lib/auth/server"
import { isValidMonthKey } from "@/lib/reports/aggregations"
import { loadReportsWorkspaceData } from "@/lib/reports/queries"
import type { ReportsWorkspaceData } from "@/lib/reports/types"

export async function loadReportsRangeAction(input: {
  fromMonth: string
  toMonth: string
}): Promise<ActionResult<ReportsWorkspaceData>> {
  try {
    const { supabase, user } = await requireCapability("reports:view")

    if (!isValidMonthKey(input.fromMonth) || !isValidMonthKey(input.toMonth)) {
      return {
        ok: false,
        error: "Invalid month range format. Expected YYYY-MM.",
        status: 400,
      }
    }

    const data = await loadReportsWorkspaceData(supabase, user, {
      fromMonth: input.fromMonth,
      toMonth: input.toMonth,
    })

    if (data.error) {
      return { ok: false, error: data.error, status: 500 }
    }

    return { ok: true, data }
  } catch (err) {
    return toActionError(err)
  }
}
