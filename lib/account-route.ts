import { NextRequest, NextResponse } from "next/server";
import { customerMutation, type MutationResult } from "@/lib/account";
import {
  bump,
  checkLimit,
  resetLimit,
  retryAfterSec,
  unbump,
} from "@/lib/rate-limit";
import {
  forbiddenOrigin,
  originAllowed,
  requireJsonBody,
  unsupportedMediaType,
} from "@/lib/request-guard";
import { forwardSessionCookies } from "@/lib/session-cookies";

export type Input = Record<string, unknown>;

export const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

/** CSRF checks and body parsing shared by every account route. */
export async function readInput(
  req: NextRequest
): Promise<Input | NextResponse> {
  if (!originAllowed(req)) return forbiddenOrigin();
  if (!requireJsonBody(req)) return unsupportedMediaType();
  const body: unknown = await req.json().catch(() => null);
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Input)
    : {};
}

export function failure(
  result: Extract<MutationResult, { ok: false }>,
  fallback: string
) {
  const status =
    result.reason === "signed-out"
      ? 401
      : result.reason === "unknown"
        ? 502
        : 400;
  return NextResponse.json({ error: result.message || fallback }, { status });
}

export function notResponding() {
  return NextResponse.json(
    { error: "The store isn't responding. Try again in a moment." },
    { status: 502 }
  );
}

type Plan = {
  query: string;
  variables: Record<string, unknown>;
  /** Extra cookies or headers once the change is saved */
  onSaved?: (req: NextRequest, out: NextResponse) => void;
};

/**
 * A route that validates its input and runs one mutation. `plan` returns the
 * mutation, or a message when the input isn't usable.
 */
export function accountAction(
  fallback: string,
  plan: (input: Input) => Plan | string
) {
  return async function handler(req: NextRequest) {
    const input = await readInput(req);
    if (input instanceof NextResponse) return input;
    const planned = plan(input);
    if (typeof planned === "string") return badRequest(planned);
    try {
      const result = await customerMutation(
        req,
        planned.query,
        planned.variables
      );
      if (!result.ok) return failure(result, fallback);
      const out = NextResponse.json({ ok: true });
      forwardSessionCookies(req, out, result.jar);
      planned.onSaved?.(req, out);
      return out;
    } catch {
      return notResponding();
    }
  };
}

/**
 * Run a mutation that checks the current password. Attempts are limited so a
 * borrowed session can't be used to guess it, and counted before any await
 * like the login limit.
 *
 * Magento saves the change before it emails the customer, so an unexpected
 * error doesn't mean nothing changed: `unconfirmed` should say so.
 */
export async function changeWithPassword(
  req: NextRequest,
  query: string,
  variables: Record<string, unknown>,
  unconfirmed: string
) {
  const key = `password:${req.cookies.get("PHPSESSID")?.value ?? ""}`;
  if (!checkLimit(key, 10)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(retryAfterSec(key)) } }
    );
  }
  bump(key, 5 * 60_000);

  try {
    const result = await customerMutation(req, query, variables);
    if (!result.ok) {
      return result.reason === "wrong-password"
        ? badRequest("Your current password isn't right.")
        : failure(result, unconfirmed);
    }
    resetLimit(key);
    const out = NextResponse.json({ ok: true });
    forwardSessionCookies(req, out, result.jar);
    return out;
  } catch {
    unbump(key);
    return NextResponse.json({ error: unconfirmed }, { status: 502 });
  }
}
