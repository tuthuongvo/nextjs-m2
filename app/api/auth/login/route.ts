import { NextRequest, NextResponse } from "next/server";
import { MAGENTO_BASE_URL } from "@/lib/magento";
import {
  absorbCookies,
  magentoFetch,
  newMagentoSession,
} from "@/lib/magento-session";
import {
  forbiddenOrigin,
  originAllowed,
  requireJsonBody,
  unsupportedMediaType,
} from "@/lib/request-guard";
import { forwardSessionCookies, setCustomerCookie } from "@/lib/session-cookies";
import {
  bump,
  checkLimit,
  resetLimit,
  retryAfterSec,
  unbump,
} from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  if (!originAllowed(req)) return forbiddenOrigin();
  if (!requireJsonBody(req)) return unsupportedMediaType();

  let email: unknown;
  let password: unknown;
  try {
    const body = await req.json();
    email = body.email;
    password = body.password;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  // Per-account throttle. The attempt is counted BEFORE any await so
  // parallel requests can't all slip past a zero counter. Only failed
  // authentications keep the count — a success resets it, and an upstream
  // error refunds it via unbump(). Trade-off: 10 wrong passwords sent by
  // an attacker lock the account for up to 5 minutes even for the owner.
  const emailKey = `login-email:${(email as string).trim().toLowerCase()}`;
  if (!checkLimit(emailKey, 10)) {
    return NextResponse.json(
      { error: "Too many attempts, try again later" },
      { status: 429, headers: { "Retry-After": String(retryAfterSec(emailKey)) } }
    );
  }
  bump(emailKey, 5 * 60_000);

  try {
    // 1. Open a Magento session for the login form
    const { jar, formKey } = await newMagentoSession();
    if (!formKey) {
      unbump(emailKey);
      return NextResponse.json(
        { error: "Service temporarily unavailable" },
        { status: 502 }
      );
    }

    // 2. Submit the storefront login form
    const loginRes = await magentoFetch(jar, "/customer/account/loginPost/", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: `${MAGENTO_BASE_URL}/customer/account/login/`,
      },
      body: new URLSearchParams({
        form_key: formKey,
        "login[username]": email.trim(),
        "login[password]": password,
      }).toString(),
    });
    absorbCookies(jar, loginRes);

    // 3. Verify the session is actually authenticated
    const sectionRes = await magentoFetch(
      jar,
      "/customer/section/load/?sections=customer"
    );
    absorbCookies(jar, sectionRes);
    const sectionJson = await sectionRes.json().catch(() => null);
    const customer = sectionJson?.customer;
    if (!customer?.fullname) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }
    resetLimit(emailKey);

    const out = NextResponse.json({
      customer: { firstname: customer.firstname, fullname: customer.fullname },
    });
    forwardSessionCookies(req, out, jar);
    setCustomerCookie(req, out, customer);
    return out;
  } catch {
    unbump(emailKey);
    return NextResponse.json(
      { error: "Service temporarily unavailable" },
      { status: 502 }
    );
  }
}
