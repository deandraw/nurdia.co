import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "./env";

export const PUBLIC_EXACT_PATHS = ["/"] as const;
export const PUBLIC_PREFIXES = ["/login", "/demo"] as const;

export const OPERATIONAL_ALLOWED_PREFIXES = [
  "/dashboard",
  "/orders",
  "/pickups",
  "/inventory",
  "/stock-history",
] as const;

export const OWNER_ONLY_PREFIXES = [
  "/products",
  "/customers",
  "/locations",
  "/transfers",
  "/reports",
  "/settings",
] as const;

export const PROTECTED_PREFIXES = [
  ...OPERATIONAL_ALLOWED_PREFIXES,
  ...OWNER_ONLY_PREFIXES,
] as const;

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isPublicRoute(pathname: string): boolean {
  if ((PUBLIC_EXACT_PATHS as readonly string[]).includes(pathname)) {
    return true;
  }
  return matchesPrefix(pathname, PUBLIC_PREFIXES);
}

function redirectWithCookies(
  targetUrl: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(targetUrl);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  const publicRoute = isPublicRoute(pathname);
  const isLoginRoute = pathname === "/login" || pathname.startsWith("/login/");

  // Public landing and /demo routes never require Supabase session validation.
  if (publicRoute && !isLoginRoute) {
    return supabaseResponse;
  }

  // Fail closed on private routes (and /login auth checks) if Supabase env is missing.
  if (!isSupabaseConfigured()) {
    if (!publicRoute) {
      return NextResponse.json(
        { error: "Konfigurasi layanan autentikasi belum tersedia." },
        { status: 503 }
      );
    }
    return supabaseResponse;
  }

  const { url, publishableKey } = getSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always validate user on server using getUser() (refreshes session tokens safely).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Unknown or unlisted non-public routes also fail closed here.
  if (!user && !publicRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  if (user && (isLoginRoute || !publicRoute)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, primary_location_id")
      .eq("id", user.id)
      .maybeSingle<{
        id: string;
        role: string;
        primary_location_id: string | null;
      }>();

    const hasValidProfile =
      Boolean(profile) &&
      (profile?.role === "owner" ||
        (profile?.role === "operational" &&
          Boolean(profile?.primary_location_id)));

    if (!hasValidProfile && !publicRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("error", "profile_missing");
      return redirectWithCookies(loginUrl, supabaseResponse);
    }

    if (hasValidProfile && isLoginRoute) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      dashUrl.search = "";
      return redirectWithCookies(dashUrl, supabaseResponse);
    }

    // Enforce server-side role-based route protection for operational accounts.
    if (
      hasValidProfile &&
      profile?.role === "operational" &&
      matchesPrefix(pathname, OWNER_ONLY_PREFIXES)
    ) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      dashUrl.search = "";
      return redirectWithCookies(dashUrl, supabaseResponse);
    }

    // Fail closed on unknown private routes not in known prefixes.
    if (hasValidProfile && !publicRoute && !matchesPrefix(pathname, PROTECTED_PREFIXES)) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      dashUrl.search = "";
      return redirectWithCookies(dashUrl, supabaseResponse);
    }
  }

  return supabaseResponse;
}
