import { NextRequest, NextResponse } from "next/server";
import { badRequest, readInput, text } from "@/lib/account-route";
import { MAGENTO_GRAPHQL_URL } from "@/lib/magento";
import { bump, checkLimit, resetLimit, retryAfterSec } from "@/lib/rate-limit";

const BAD_LINK =
  "This link has expired or doesn't belong to that email address. Request a new one.";
// Magento saves the password before it emails the customer about it
const UNCONFIRMED =
  "We couldn't confirm the change. Try signing in with your new password, and request a new link if it doesn't work.";

/** Set a new password with the token from the reset email. */
export async function POST(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const email = text(input.email);
  const token = text(input.token);
  const { newPassword } = input;

  if (!email || email.length > 254) {
    return badRequest("Enter the email address of your account.");
  }
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    newPassword.length > 128
  ) {
    return badRequest("Choose a new password of 8 to 128 characters.");
  }
  if (!/^[\w-]{16,128}$/.test(token)) return badRequest(BAD_LINK);

  // Counted before any await, like the login limit
  const key = `reset-email:${email.toLowerCase()}`;
  if (!checkLimit(key, 10)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(retryAfterSec(key)) } }
    );
  }
  bump(key, 15 * 60_000);

  try {
    const res = await fetch(MAGENTO_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `mutation ResetPassword($email: String!, $token: String!, $new: String!) {
          resetPassword(email: $email, resetPasswordToken: $token, newPassword: $new)
        }`,
        variables: { email, token, new: newPassword },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json();
    if (json.data?.resetPassword === true) {
      resetLimit(key);
      return NextResponse.json({ ok: true });
    }

    const error = json.errors?.[0];
    if (error?.extensions?.category === "graphql-input") {
      // Only the password rules are passed on: the other messages tell a wrong
      // token from an email without an account
      return badRequest(
        /classes of characters|characters in password|at least \d+/i.test(
          error.message
        )
          ? error.message
          : BAD_LINK
      );
    }
    console.error("Magento password reset error:", error?.message);
  } catch (e) {
    console.error("Password reset failed:", e);
  }
  return NextResponse.json({ error: UNCONFIRMED }, { status: 502 });
}
