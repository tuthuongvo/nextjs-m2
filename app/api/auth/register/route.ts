import { NextRequest, NextResponse } from "next/server";
import { MAGENTO_GRAPHQL_URL } from "@/lib/magento";
import {
  forbiddenOrigin,
  originAllowed,
  requireJsonBody,
  unsupportedMediaType,
} from "@/lib/request-guard";
import { bump, checkLimit, retryAfterSec } from "@/lib/rate-limit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  if (!originAllowed(req)) return forbiddenOrigin();
  if (!requireJsonBody(req)) return unsupportedMediaType();

  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { firstname, lastname, email, password } = input as Record<
    string,
    unknown
  >;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const f = str(firstname);
  const l = str(lastname);
  const e = str(email);
  const p = typeof password === "string" ? password : "";

  if (!f || !l || !e || !p) {
    return NextResponse.json(
      { error: "All fields are required" },
      { status: 400 }
    );
  }

  // Per-email throttle on well-formed attempts only — no global counter,
  // which would let one client lock out the whole shop.
  const emailKey = `register-email:${e.toLowerCase()}`;
  if (!checkLimit(emailKey, 5)) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(retryAfterSec(emailKey)) } }
    );
  }
  bump(emailKey, 60 * 60_000);

  if (!EMAIL_RE.test(e) || e.length > 254) {
    return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
  }
  if (p.length < 8 || p.length > 128) {
    return NextResponse.json(
      { error: "Password must be 8-128 characters" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(MAGENTO_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `
          mutation Register($input: CustomerCreateInput!) {
            createCustomerV2(input: $input) {
              customer { email firstname lastname }
            }
          }
        `,
        variables: { input: { firstname: f, lastname: l, email: e, password: p } },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json();
    if (json.errors?.length) {
      // Don't leak Magento internals (e.g. "email already exists")
      console.error("Magento register error:", json.errors[0].message);
      return NextResponse.json(
        { error: "Registration failed" },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Service temporarily unavailable" },
      { status: 502 }
    );
  }
}
