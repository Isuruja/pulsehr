import { AuthorizationError } from "./server"

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: 400 | 401 | 403 | 500 }

export function toActionError(err: unknown): {
  ok: false
  error: string
  status: 400 | 401 | 403 | 500
} {
  if (err instanceof AuthorizationError) {
    return {
      ok: false,
      error: err.message,
      status: err.status,
    }
  }

  return {
    ok: false,
    error: "An unexpected server error occurred.",
    status: 500,
  }
}
