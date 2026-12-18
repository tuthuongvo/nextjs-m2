import { NextRequest, NextResponse } from "next/server";

/**
 * CSRF guard for mutating routes: only accept requests whose Origin matches
 * the host the request was sent to. SameSite=Lax cookies alone don't stop
 * login-CSRF because the attack doesn't need existing cookies.
 */
export function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  // Non-browser clients (curl, server-to-server) send no Origin — allow them.
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export function forbiddenOrigin() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export function requireJsonBody(req: NextRequest): boolean {
  const ct = req.headers.get("content-type") ?? "";
  return ct.toLowerCase().startsWith("application/json");
}

export function unsupportedMediaType() {
  return NextResponse.json(
    { error: "Content-Type must be application/json" },
    { status: 415 }
  );
}
