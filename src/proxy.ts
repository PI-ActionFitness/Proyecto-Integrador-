import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { CHANGE_PASSWORD_PATH, passwordGate } from "@/lib/password-gate";

const COMPANY_REGISTRATION_PATH = "/registrar-gimnasio";

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetInSec: number } {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (rateLimitMap.size > 5000) {
    for (const [key, value] of rateLimitMap.entries()) {
      if (now > value.resetAt) rateLimitMap.delete(key);
    }
  }

  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS - 1, resetInSec: 60 };
  }

  if (record.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const resetInSec = Math.ceil((record.resetAt - now) / 1000);
    return { allowed: false, remaining: 0, resetInSec };
  }

  record.count += 1;
  const resetInSec = Math.ceil((record.resetAt - now) / 1000);
  return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS - record.count, resetInSec };
}

export default withAuth(
  function proxy(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;
    const hasError = req.nextUrl.searchParams.has("error");

    if (
      (pathname.startsWith("/api/register") || pathname.startsWith("/api/auth")) &&
      req.method === "POST"
    ) {
      const forwardedFor = req.headers.get("x-forwarded-for");
      const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";
      const limit = checkRateLimit(ip);

      if (!limit.allowed) {
        return new NextResponse(
          JSON.stringify({
            error: `Demasiados intentos. Has superado el límite de seguridad (máximo 5 intentos por minuto). Por favor intenta de nuevo en ${limit.resetInSec} segundos.`,
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": String(limit.resetInSec),
            },
          }
        );
      }
    }

    // Rutas públicas de API: no requieren sesión (el rate limit ya se aplicó arriba)
    if (
      pathname.startsWith("/api/register") ||
      pathname.startsWith("/api/auth")
    ) {
      return NextResponse.next();
    }

    if (pathname === "/login" || pathname === "/register") {
      if (hasError) {
        const response = NextResponse.next();
        response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
        response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
        return response;
      }

      if (token) {
        const destination = token.role === "ADMIN" ? "/admin" : "/dashboard";
        return NextResponse.redirect(new URL(destination, req.url));
      }
      return NextResponse.next();
    }

    // La landing es pública; si ya hay sesión, enviamos directo al panel.
    if (pathname === "/") {
      if (token) {
        const destination = token.role === "ADMIN" ? "/admin" : "/dashboard";
        return NextResponse.redirect(new URL(destination, req.url));
      }
      return NextResponse.next();
    }

    // Registro de empresa: público, no usa la sesión de esta app.
    if (pathname === COMPANY_REGISTRATION_PATH) return NextResponse.next();

    if (pathname.startsWith("/admin") && token?.role !== "ADMIN") {
      const url = new URL("/login", req.url);
      url.searchParams.set("callbackUrl", "/admin");
      url.searchParams.set("error", "AccessDenied");
      const response = NextResponse.redirect(url);
      response.cookies.set("next-auth.session-token", "", { maxAge: 0, path: "/" });
      response.cookies.set("__Secure-next-auth.session-token", "", { maxAge: 0, path: "/" });
      return response;
    }

    if (!token) {
      const url = new URL("/login", req.url);
      if (pathname !== "/") url.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(url);
    }

    // Contraseña temporal (reinicio con la cédula): nada más hasta cambiarla (E1.3).
    const gate = passwordGate(pathname, Boolean(token.mustChangePassword));
    if (gate === "redirect") {
      return NextResponse.redirect(new URL(CHANGE_PASSWORD_PATH, req.url));
    }
    if (gate === "forbid") {
      return NextResponse.json(
        { error: "Debes cambiar tu contraseña temporal antes de continuar." },
        { status: 403 },
      );
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ req, token }) => {
        const pathname = req.nextUrl.pathname;
        if (
          pathname === "/" ||
          pathname === "/login" ||
          pathname === "/register" ||
          pathname === COMPANY_REGISTRATION_PATH ||
          pathname.startsWith("/api/auth") ||
          pathname.startsWith("/api/register")
        ) {
          return true;
        }
        return !!token;
      },
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/login",
    "/register",
    "/api/register",
    "/api/auth/:path*",
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};