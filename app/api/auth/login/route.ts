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
import {
  bump,
  checkLimit,
  resetLimit,
  retryAfterSec,
  unbump,
} from "@/lib/rate-limit";

const FORWARDED_COOKIES = new Set(["PHPSESSID", "private_content_version"]);

function setJarCookies(req: NextRequest, out: NextResponse, jar: Map<string, string>) {
  const secure = req.nextUrl.protocol === "https:" ? "; Secure" : "";
  for (const [name, value] of jar.entries()) {
    if (!FORWARDED_COOKIES.has(name)) continue;
    const httpOnly = name === "PHPSESSID" ? "; HttpOnly" : "";
    out.headers.append(
      "Set-Cookie",
      `${name}=${value}; Path=/; SameSite=Lax${httpOnly}${secure}`
    );
  }
}

/** Display-only customer info, readable by client JS (no secrets). */
function customerCookie(
  customer: { firstname?: string; fullname?: string },
  secure: boolean
) {
  const payload = Buffer.from(
    JSON.stringify({
      firstname: customer.firstname ?? "",
      fullname: customer.fullname ?? "",
    })
  ).toString("base64url");
  return `m2_customer=${payload}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
}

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
    setJarCookies(req, out, jar);
    out.headers.append(
      "Set-Cookie",
      customerCookie(customer, req.nextUrl.protocol === "https:")
    );
    return out;
  } catch {
    unbump(emailKey);
    return NextResponse.json(
      { error: "Service temporarily unavailable" },
      { status: 502 }
    );
  }
}
