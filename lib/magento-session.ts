import { MAGENTO_BASE_URL } from "@/lib/magento";

export type CookieJar = Map<string, string>;

export function createCookieJar(): CookieJar {
  return new Map();
}

export function absorbCookies(jar: CookieJar, res: Response) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const pair = c.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
}

export function cookieHeader(jar: CookieJar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

export function magentoFetch(
  jar: CookieJar,
  path: string,
  init: RequestInit = {}
) {
  return fetch(`${MAGENTO_BASE_URL}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    ...init,
    headers: {
      ...(init.headers ?? {}),
      cookie: cookieHeader(jar),
    },
  });
}

export async function newMagentoSession(
  existingPhpSessid?: string
): Promise<{
  jar: CookieJar;
  formKey: string | null;
}> {
  const jar = createCookieJar();
  if (existingPhpSessid) jar.set("PHPSESSID", existingPhpSessid);
  const res = await magentoFetch(jar, "/checkout/cart/");
  absorbCookies(jar, res);
  const html = await res.text();
  const formKey =
    html.match(/name="form_key"[^>]*value="([^"]+)"/)?.[1] ?? null;
  return { jar, formKey };
}
