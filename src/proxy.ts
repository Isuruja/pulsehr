import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseEnv } from "@/lib/supabase/env"
import {
  canAccessRoute,
  getDefaultRouteForRole,
  getPostLoginRedirect,
} from "@/lib/auth/roles"
import { fetchUserProfileContext } from "@/lib/auth/server"

const PUBLIC_AUTH_ROUTES = new Set(["/login", "/auth/callback"])

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_AUTH_ROUTES.has(pathname)) return true
  return pathname.startsWith("/auth/")
}

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url)
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie)
  })
  return redirectResponse
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request,
  })

  const { url, anonKey } = getSupabaseEnv()

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        response = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  // Refresh session if expired and validate JWT against Supabase Auth server.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname, search } = request.nextUrl

  if (isPublicRoute(pathname)) {
    if (pathname === "/login" && user) {
      const profile = await fetchUserProfileContext(supabase, user.id)
      if (profile && profile.status === "Active") {
        const target = getPostLoginRedirect(
          profile,
          request.nextUrl.searchParams.get("next")
        )
        return redirectWithCookies(new URL(target, request.url), response)
      }
      // Inactive or missing profile: clear session so user stays on /login
      await supabase.auth.signOut()
    }
    return response
  }

  // Protected application routes
  if (!user) {
    const loginUrl = new URL("/login", request.url)
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`)
    }
    return redirectWithCookies(loginUrl, response)
  }

  const profile = await fetchUserProfileContext(supabase, user.id)

  if (!profile || profile.status !== "Active") {
    await supabase.auth.signOut()
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set(
      "error",
      profile ? "account_inactive" : "profile_missing"
    )
    return redirectWithCookies(loginUrl, response)
  }

  if (!canAccessRoute(profile, pathname)) {
    const fallbackUrl = new URL(
      getDefaultRouteForRole(profile.role),
      request.url
    )
    return redirectWithCookies(fallbackUrl, response)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public static assets (svg, png, jpg, jpeg, gif, webp, ico)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
