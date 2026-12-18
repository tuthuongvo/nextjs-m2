import { NextRequest, NextResponse } from "next/server";
import {
  absorbCookies,
  createCookieJar,
  magentoFetch,
} from "@/lib/magento-session";
import { forbiddenOrigin, originAllowed } from "@/lib/request-guard";

export async function POST(req: NextRequest) {
  if (!originAllowed(req)) return forbiddenOrigin();

  const phpSessid = req.cookies.get("PHPSESSID")?.value;

  // Best-effort logout on the Magento side so the customer session dies too
  if (phpSessid) {
    try {
      const jar = createCookieJar();
      jar.set("PHPSESSID", phpSessid);
      const res = await magentoFetch(jar, "/customer/account/logout/");
      absorbCookies(jar, res);
    } catch {
      // ignore — local cookies are cleared regardless
    }
  }

  const out = NextResponse.json({ ok: true });
  const secure = req.nextUrl.protocol === "https:" ? "; Secure" : "";
  out.headers.append(
    "Set-Cookie",
    `PHPSESSID=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`
  );
  out.headers.append(
    "Set-Cookie",
    `m2_customer=; Path=/; Max-Age=0; SameSite=Lax${secure}`
  );
  return out;
}
