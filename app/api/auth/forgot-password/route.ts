import { after, NextRequest, NextResponse } from "next/server";
import { badRequest, readInput, text } from "@/lib/account-route";
import { MAGENTO_GRAPHQL_URL } from "@/lib/magento";
import { bump, checkLimit, retryAfterSec } from "@/lib/rate-limit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function requestReset(email: string) {
  try {
    const res = await fetch(MAGENTO_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `mutation RequestPasswordReset($email: String!) {
          requestPasswordResetEmail(email: $email)
        }`,
        variables: { email },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json();
    // An error means no such customer, which is nothing to report. False means
    // the customer exists but the email didn't go out.
    if (json.data?.requestPasswordResetEmail === false) {
      console.error("Magento couldn't send a password reset email");
    }
  } catch (e) {
    console.error("Password reset request failed:", e);
  }
}

/**
 * Ask Magento to email a reset link. The answer is the same whether or not the
 * account exists, and is sent before Magento is called: how long Magento takes
 * would give it away too.
 */
export async function POST(req: NextRequest) {
  const input = await readInput(req);
  if (input instanceof NextResponse) return input;
  const email = text(input.email);
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return badRequest("Enter a valid email address.");
  }

  const key = `forgot-email:${email.toLowerCase()}`;
  if (!checkLimit(key, 5)) {
    return NextResponse.json(
      { error: "Too many requests for this email. Try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfterSec(key)) } }
    );
  }
  bump(key, 60 * 60_000);

  after(() => requestReset(email));
  return NextResponse.json({ ok: true });
}
