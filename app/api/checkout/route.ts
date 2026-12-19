import { NextRequest, NextResponse } from "next/server";
import { MAGENTO_BASE_URL } from "@/lib/magento";
import {
  absorbCookies,
  magentoFetch,
  newMagentoSession,
  type CookieJar,
} from "@/lib/magento-session";
import {
  forbiddenOrigin,
  originAllowed,
  requireJsonBody,
  unsupportedMediaType,
} from "@/lib/request-guard";
import { acquireSlot } from "@/lib/rate-limit";

type IncomingItem = {
  id: string;
  qty: number;
  superAttribute?: Record<string, string>;
};

const MAX_ITEMS = 50;
const MAX_QTY = 999;
const MAX_SUPER_ATTRS = 10;
const DIGITS = /^\d+$/;

/** Cookies we actually need downstream — drops Magento noise & huge values. */
const FORWARDED_COOKIES = new Set(["PHPSESSID", "private_content_version"]);

function isValidItem(i: unknown): i is IncomingItem {
  if (typeof i !== "object" || i === null) return false;
  const item = i as IncomingItem;
  // GraphQL returns numeric ids; accept both number and numeric string
  const id = String(item.id ?? "");
  if (!DIGITS.test(id)) return false;
  item.id = id;
  if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_QTY) {
    return false;
  }
  if (item.superAttribute !== undefined) {
    if (typeof item.superAttribute !== "object" || item.superAttribute === null) {
      return false;
    }
    const entries = Object.entries(item.superAttribute);
    if (entries.length > MAX_SUPER_ATTRS) return false;
    return entries.every(
      ([k, v]) => DIGITS.test(k) && DIGITS.test(String(v))
    );
  }
  return true;
}

type MagentoCart = {
  summary_count: number;
  items: {
    product_id: string | number;
    qty: number;
    options?: { option_id: string | number; option_value: string | number }[];
  }[];
};

async function loadMagentoCart(jar: CookieJar): Promise<MagentoCart> {
  const res = await magentoFetch(jar, "/customer/section/load/?sections=cart");
  absorbCookies(jar, res);
  const cart = (await res.json())?.cart;
  if (!cart) throw new Error("Magento returned no cart");
  return { summary_count: cart.summary_count ?? 0, items: cart.items ?? [] };
}

/** Whether the Magento cart already holds exactly these items. */
function holdsExactly(cart: MagentoCart, items: IncomingItem[]) {
  const key = (id: unknown, qty: number, options: [unknown, unknown][]) =>
    `${id}|${qty}|${options.map(([k, v]) => `${k}=${v}`).sort().join("&")}`;
  const inMagento = cart.items.map((i) =>
    key(
      i.product_id,
      Number(i.qty),
      (i.options ?? []).map((o) => [o.option_id, o.option_value])
    )
  );
  const wanted = items.map((i) =>
    key(i.id, i.qty, Object.entries(i.superAttribute ?? {}))
  );
  return inMagento.sort().join("\n") === wanted.sort().join("\n");
}

async function emptyMagentoCart(jar: CookieJar, formKey: string) {
  const res = await magentoFetch(jar, "/checkout/cart/updatePost/", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Referer: `${MAGENTO_BASE_URL}/checkout/cart/`,
    },
    body: new URLSearchParams({
      form_key: formKey,
      update_cart_action: "empty_cart",
    }).toString(),
  });
  absorbCookies(jar, res);
}

async function addToMagentoCart(
  jar: CookieJar,
  formKey: string,
  item: IncomingItem
) {
  const body = new URLSearchParams({
    product: item.id,
    item: item.id,
    form_key: formKey,
    qty: String(item.qty),
  });
  for (const [attrId, valueIndex] of Object.entries(item.superAttribute ?? {})) {
    body.append(`super_attribute[${attrId}]`, String(valueIndex));
  }
  const res = await magentoFetch(jar, `/checkout/cart/add/product/${item.id}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Referer: `${MAGENTO_BASE_URL}/checkout/cart/`,
    },
    body: body.toString(),
  });
  absorbCookies(jar, res);
}

function sessionCookies(
  req: NextRequest,
  jar: CookieJar
) {
  const headers = new Headers();
  const secure = req.nextUrl.protocol === "https:" ? "; Secure" : "";
  for (const [name, value] of jar.entries()) {
    if (!FORWARDED_COOKIES.has(name)) continue;
    const httpOnly = name === "PHPSESSID" ? "; HttpOnly" : "";
    headers.append(
      "Set-Cookie",
      `${name}=${value}; Path=/; SameSite=Lax${httpOnly}${secure}`
    );
  }
  return headers;
}

/**
 * Checkout fallback: instead of implementing checkout in Next.js, we resume
 * the browser's Magento session, make its cart match the one the customer sees
 * here through the Magento storefront's own cart controllers, then hand the
 * session cookie back and redirect to the Magento checkout.
 */
export async function POST(req: NextRequest) {
  if (!originAllowed(req)) return forbiddenOrigin();
  if (!requireJsonBody(req)) return unsupportedMediaType();

  let items: unknown;
  try {
    items = (await req.json()).items;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }
  if (items.length > MAX_ITEMS || !items.every(isValidItem)) {
    return NextResponse.json({ error: "Invalid cart items" }, { status: 400 });
  }

  // Concurrency cap instead of a time-window limit: bounds simultaneous
  // Magento calls without letting anyone lock out the whole shop.
  const phpSessid = req.cookies.get("PHPSESSID")?.value;
  // Two checkouts filling the same Magento cart at once would mix their items
  const releaseSession = phpSessid
    ? acquireSlot(`checkout:${phpSessid}`, 1)
    : () => {};
  if (!releaseSession) {
    return NextResponse.json(
      { error: "Your checkout is already being prepared" },
      { status: 409 }
    );
  }
  const release = acquireSlot("checkout", 20);
  if (!release) {
    releaseSession();
    return NextResponse.json(
      { error: "Checkout is busy, try again in a moment" },
      { status: 503 }
    );
  }

  try {
    // 1. Resume the browser's Magento session (guest or authenticated) for form_key
    const { jar, formKey } = await newMagentoSession(phpSessid);
    if (!formKey) {
      return NextResponse.json(
        { error: "Checkout is temporarily unavailable" },
        { status: 502 }
      );
    }

    // 2. Make the Magento cart match this one. The session may still hold items
    // from an earlier checkout: adding on top of them would double quantities
    // and bring back items the customer has since removed.
    let cart = await loadMagentoCart(jar);
    if (!holdsExactly(cart, items)) {
      if (cart.items.length > 0) await emptyMagentoCart(jar, formKey);
      for (const item of items) await addToMagentoCart(jar, formKey, item);
      cart = await loadMagentoCart(jar);
    }

    // 3. Verify it holds that many items: fewer means one couldn't be added,
    // more means old ones are still there
    const expectedCount = items.reduce((n, i) => n + i.qty, 0);
    if (cart.summary_count !== expectedCount) {
      return NextResponse.json(
        { error: "Some items could not be added to the Magento cart" },
        { status: 502 }
      );
    }

    // 4. Hand the Magento session cookies to the browser, then redirect
    const out = NextResponse.json({
      redirect: `${MAGENTO_BASE_URL}/checkout/`,
      added: cart.summary_count,
      total: expectedCount,
    });
    sessionCookies(req, jar).forEach((v, k) => out.headers.append(k, v));
    return out;
  } catch {
    return NextResponse.json(
      { error: "Checkout is temporarily unavailable" },
      { status: 502 }
    );
  } finally {
    release();
    releaseSession();
  }
}
