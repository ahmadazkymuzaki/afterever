import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "everafter_session";
const ADMIN_SESSION_COOKIE_NAME = "everafter_admin_session";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function buildAllowedOrigins(request: NextRequest): Set<string> {
  const allowed = new Set<string>([request.nextUrl.origin]);
  const trustProxy =
    process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";

  const hostHeaders = trustProxy ? ["host", "x-forwarded-host"] : ["host"];
  for (const headerName of hostHeaders) {
    const rawHost = request.headers.get(headerName)?.split(",")[0]?.trim();
    if (rawHost) {
      allowed.add(`http://${rawHost}`);
      allowed.add(`https://${rawHost}`);
    }
  }

  for (const envVal of [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.APP_URL,
  ]) {
    if (envVal) {
      try {
        allowed.add(new URL(envVal).origin);
      } catch {
        // ignore invalid env URL
      }
    }
  }

  return allowed;
}

function passesCsrfCheck(request: NextRequest): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");

  if (!originHeader && !refererHeader) {
    // Non-browser API clients (curl, server-to-server, Node fetch) omit Origin/Referer
    return true;
  }

  const allowedOrigins = buildAllowedOrigins(request);

  if (originHeader) {
    try {
      const origin = new URL(originHeader).origin;
      return allowedOrigins.has(origin);
    } catch {
      return false;
    }
  }

  if (refererHeader) {
    try {
      const origin = new URL(refererHeader).origin;
      return allowedOrigins.has(origin);
    } catch {
      return false;
    }
  }

  return true;
}

function buildRedirectUrl(
  request: NextRequest,
  targetPath: string,
  nextPath?: string
): URL {
  const url = request.nextUrl.clone();
  url.pathname = targetPath;
  url.search = "";

  const trustProxy =
    process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";
  const hostHeader =
    (trustProxy ? request.headers.get("x-forwarded-host") : null)?.split(",")[0]?.trim() ||
    request.headers.get("host")?.split(",")[0]?.trim();
  if (hostHeader) {
    url.host = hostHeader;
  }

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === "https" || forwardedProto === "http") {
    url.protocol = `${forwardedProto}:`;
  }

  if (nextPath) {
    url.searchParams.set("next", nextPath);
  }
  return url;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (
      MUTATING_METHODS.has(request.method) &&
      !pathname.startsWith("/api/webhooks/")
    ) {
      if (!passesCsrfCheck(request)) {
        return NextResponse.json(
          { error: "Permintaan lintas situs ditolak (CSRF)." },
          { status: 403 }
        );
      }
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
      return NextResponse.next();
    }
    const hasAdminSession = Boolean(
      request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value
    );
    if (!hasAdminSession) {
      const nextTarget = search ? `${pathname}${search}` : pathname;
      console.warn(
        JSON.stringify({
          source: "everafter-security",
          ts: new Date().toISOString(),
          level: "warn",
          category: "AUTH",
          event: "MIDDLEWARE_ADMIN_REDIRECT",
          path: pathname,
          detail: {
            host: request.headers.get("host") || request.nextUrl.host,
            hasAdminSessionCookie: false,
            redirectTo: "/admin/login",
          },
        })
      );
      return NextResponse.redirect(
        buildRedirectUrl(request, "/admin/login", nextTarget)
      );
    }
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const isProtectedPath =
    pathname.startsWith("/app") || pathname.startsWith("/onboarding");

  if (isProtectedPath && !hasSession) {
    const nextTarget = search ? `${pathname}${search}` : pathname;
    console.warn(
      JSON.stringify({
        source: "everafter-security",
        ts: new Date().toISOString(),
        level: "warn",
        category: "AUTH",
        event: "MIDDLEWARE_AUTH_REDIRECT",
        path: pathname,
        detail: {
          host: request.headers.get("host") || request.nextUrl.host,
          hasSessionCookie: false,
          redirectTo: "/login",
        },
      })
    );
    return NextResponse.redirect(
      buildRedirectUrl(request, "/login", nextTarget)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/onboarding/:path*", "/admin/:path*", "/api/:path*"],
};
