import type { NextRequest, NextResponse } from "next/server";
import type { CookieJar } from "@/lib/magento-session";

/** Cookies the browser needs from Magento; everything else is dropped. */
const FORWARDED_COOKIES = new Set(["PHPSESSID", "private_content_version"]);

function secureFlag(req: NextRequest) {
  return req.nextUrl.protocol === "https:" ? "; Secure" : "";
}

/** Hand the Magento session cookies in `jar` to the browser. */
export function forwardSessionCookies(
  req: NextRequest,
  out: NextResponse,
  jar: CookieJar
) {
  for (const [name, value] of jar.entries()) {
    if (!FORWARDED_COOKIES.has(name)) continue;
    const httpOnly = name === "PHPSESSID" ? "; HttpOnly" : "";
    out.headers.append(
      "Set-Cookie",
      `${name}=${value}; Path=/; SameSite=Lax${httpOnly}${secureFlag(req)}`
    );
  }
}

/** Display-only customer info, readable by client JS (no secrets). */
export function setCustomerCookie(
  req: NextRequest,
  out: NextResponse,
  customer: { firstname?: string; fullname?: string }
) {
  const payload = Buffer.from(
    JSON.stringify({
      firstname: customer.firstname ?? "",
      fullname: customer.fullname ?? "",
    })
  ).toString("base64url");
  out.headers.append(
    "Set-Cookie",
    `m2_customer=${payload}; Path=/; SameSite=Lax${secureFlag(req)}`
  );
}
