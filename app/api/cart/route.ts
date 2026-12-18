import { NextRequest, NextResponse } from "next/server";
import { MAGENTO_BASE_URL, MAGENTO_GRAPHQL_URL, mediaUrl } from "@/lib/magento";
import type { CartItem } from "@/lib/cart";

type MagentoCartSection = {
  cart?: {
    summary_count: number;
    items?: Array<{
      product_id: string;
      product_name: string;
      product_sku: string;
      product_type: string;
      product_url?: string;
      product_price_value?: string;
      qty: number;
      options?: Array<{
        label: string;
        value: string;
        option_id: number | string;
        option_value: number | string;
      }>;
      product_image?: { src?: string } | null;
    }>;
  };
};

async function getCurrency(): Promise<string> {
  try {
    const res = await fetch(MAGENTO_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "{ storeConfig { base_currency_code } }",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json();
    return json?.data?.storeConfig?.base_currency_code ?? "USD";
  } catch {
    return "USD";
  }
}

/** Magento product_url -> Next.js PDP path */
function toAppUrl(productUrl: string | undefined, urlKey: string) {
  if (productUrl) {
    try {
      const u = new URL(productUrl);
      const slug = u.pathname.replace(/\.html$/, "").replace(/^\//, "");
      if (slug) return `/product/${slug}`;
    } catch {
      // fall through
    }
  }
  return `/product/${urlKey}`;
}

export async function GET(req: NextRequest) {
  const phpSessid = req.cookies.get("PHPSESSID")?.value;
  if (!phpSessid) {
    return NextResponse.json({ items: [] });
  }

  try {
    const res = await fetch(
      `${MAGENTO_BASE_URL}/customer/section/load/?sections=cart`,
      {
        headers: { cookie: `PHPSESSID=${phpSessid}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!res.ok) {
      return NextResponse.json({ items: [] });
    }
    const data = (await res.json()) as MagentoCartSection;
    const magentoItems = data.cart?.items ?? [];
    if (magentoItems.length === 0) {
      return NextResponse.json({ items: [] });
    }

    const currency = await getCurrency();
    const items: CartItem[] = magentoItems.map((i) => {
      const superAttribute =
        i.options && i.options.length > 0
          ? Object.fromEntries(
              i.options.map((o) => [String(o.option_id), String(o.option_value)])
            )
          : undefined;
      const optionLabels =
        i.options && i.options.length > 0
          ? i.options.map((o) => `${o.label}: ${o.value}`)
          : undefined;
      return {
        id: i.product_id,
        sku: i.product_sku,
        name: i.product_name,
        url: toAppUrl(i.product_url, i.product_sku),
        image: mediaUrl(i.product_image?.src),
        price: {
          value: Number(i.product_price_value ?? 0),
          currency,
        },
        qty: i.qty,
        superAttribute,
        optionLabels,
      };
    });

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}
