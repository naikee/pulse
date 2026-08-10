import { NextRequest, NextResponse } from "next/server";

/**
 * Edge middleware: auth guard for protected pages, nonce-based CSP, and
 * security headers. Real session validation happens server-side in each
 * page/action; this only gates on cookie presence for fast redirects.
 */

const SESSION_COOKIE = "pulse.session_token";
// Secure builds prefix auth cookies with `__Secure-`; match either so the
// guard works identically on HTTP (dev) and HTTPS (prod) deployments.
const SESSION_COOKIE_SECURE = "__Secure-pulse.session_token";

const PUBLIC_PATHS = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/mfa",
]);

const isDev = process.env.NODE_ENV === "development";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const nonce = crypto.randomUUID();

  // Pass the nonce to Next.js so its inline scripts adopt it.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applySecurityHeaders(response, nonce);

  // ─── Bot detection placeholder ───────────────────────────────────────────
  // Full bot management lands with the moderation system (Step 12). This
  // marks obvious non-browser clients so downstream logic can adapt.
  const ua = request.headers.get("user-agent") ?? "";
  if (ua === "" || /(curl|wget|python-requests|go-http-client|scrapy|facebookexternalhit|baiduspider)/i.test(ua)) {
    response.headers.set("x-bot-detected", "1");
  }

  // ─── Auth guard (cookie presence; real check server-side) ────────────────
  const isProtectedPage =
    !pathname.startsWith("/api") && !PUBLIC_PATHS.has(pathname);
  const hasSession =
    request.cookies.has(SESSION_COOKIE) || request.cookies.has(SESSION_COOKIE_SECURE);
  if (isProtectedPage && !hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("callbackURL", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return response;
}

function applySecurityHeaders(response: NextResponse, nonce: string) {
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "connect-src 'self' ws: wss:",
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-DNS-Prefetch-Control", "off");
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)",
  ],
};
