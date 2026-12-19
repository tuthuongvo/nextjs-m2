import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  MAGENTO_GRAPHQL_URL,
  PRODUCT_FIELDS,
  type ConfigurableOption,
  type Money,
  type Product,
} from "@/lib/magento";
import {
  absorbCookies,
  createCookieJar,
  type CookieJar,
} from "@/lib/magento-session";

// Server only: every call here acts as the customer who owns PHPSESSID.

export type AccountAddress = {
  uid: string;
  firstname: string;
  lastname: string;
  company?: string | null;
  street: string[];
  city: string;
  region?: { region?: string | null; region_id?: number | null } | null;
  postcode?: string | null;
  country_code: string;
  telephone?: string | null;
  default_billing: boolean;
  default_shipping: boolean;
};

export type OrderSummary = {
  number: string;
  /** UTC, "YYYY-MM-DD HH:MM:SS" */
  order_date: string;
  status: string;
  total: { grand_total: Money };
  items: { product_name: string; quantity_ordered: number }[];
};

export type OrderAddress = {
  firstname: string;
  lastname: string;
  company?: string | null;
  street: (string | null)[];
  city: string;
  region?: string | null;
  postcode?: string | null;
  country_code?: string | null;
  telephone?: string | null;
};

export type OrderItem = {
  id: string;
  product_name: string;
  product_sku: string;
  product_url_key?: string | null;
  quantity_ordered: number;
  product_sale_price: Money;
  selected_options?: { label: string; value: string }[] | null;
  /** Null once the product is gone from the catalog */
  product?:
    | (Product & { configurable_options?: ConfigurableOption[] | null })
    | null;
};

export type OrderDetail = Omit<OrderSummary, "items" | "total"> & {
  items: OrderItem[];
  shipping_method?: string | null;
  shipping_address?: OrderAddress | null;
  billing_address?: OrderAddress | null;
  payment_methods?: { name: string }[] | null;
  shipments?:
    | {
        number: string;
        tracking?: { title: string; number?: string | null }[] | null;
      }[]
    | null;
  total: {
    grand_total: Money;
    subtotal_excl_tax: Money;
    total_shipping: Money;
    total_tax: Money;
    discounts?: { label: string; amount: Money }[] | null;
  };
};

export type Profile = {
  firstname: string;
  lastname: string;
  email: string;
  is_subscribed: boolean;
};

type GraphqlError = { message: string; extensions?: { category?: string } };

const SESSION_ID = /^[\w,-]{1,256}$/;

async function customerGraphql<T>(
  jar: CookieJar,
  query: string,
  variables: Record<string, unknown>
): Promise<{ data?: T; error?: GraphqlError }> {
  const res = await fetch(MAGENTO_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      cookie: `PHPSESSID=${jar.get("PHPSESSID")}`,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  absorbCookies(jar, res);
  const json = await res.json();
  return { data: json.data, error: json.errors?.[0] };
}

function sessionJar(phpSessid: string | undefined): CookieJar | null {
  if (!phpSessid || !SESSION_ID.test(phpSessid)) return null;
  const jar = createCookieJar();
  jar.set("PHPSESSID", phpSessid);
  return jar;
}

/**
 * Magento uses the same error category for "not signed in" and for things a
 * signed-in customer may not do, such as deleting a default address.
 */
function isSignedOut(error: GraphqlError) {
  return (
    error.extensions?.category === "graphql-authorization" &&
    /customer isn't authorized/i.test(error.message)
  );
}

/** Query as the signed-in customer; null when the session isn't signed in. */
async function customerQuery<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T | null> {
  const jar = sessionJar((await cookies()).get("PHPSESSID")?.value);
  if (!jar) return null;
  const { data, error } = await customerGraphql<T>(jar, query, variables);
  if (error && isSignedOut(error)) return null;
  if (error || !data) {
    throw new Error(`Magento account: ${error?.message ?? "empty response"}`);
  }
  return data;
}

const ADDRESS_FIELDS = `
  uid firstname lastname company street city region { region region_id }
  postcode country_code telephone default_billing default_shipping
`;

const ORDER_SUMMARY_FIELDS = `
  number
  order_date
  status
  total { grand_total { value currency } }
  items { product_name quantity_ordered }
`;

const NEWEST_FIRST = "sort: { sort_field: CREATED_AT, sort_direction: DESC }";

type OrderPage = {
  total_count: number;
  items: OrderSummary[];
  page_info: { total_pages: number };
};

export async function getOverview() {
  const data = await customerQuery<{
    customer: Profile & { addresses: AccountAddress[]; orders: OrderPage };
  }>(`
    query AccountOverview {
      customer {
        firstname lastname email is_subscribed
        addresses { ${ADDRESS_FIELDS} }
        orders(pageSize: 3, ${NEWEST_FIRST}) {
          total_count
          page_info { total_pages }
          items { ${ORDER_SUMMARY_FIELDS} }
        }
      }
    }
  `);
  return data?.customer ?? null;
}

export async function getProfile() {
  const data = await customerQuery<{ customer: Profile }>(`
    query AccountProfile {
      customer { firstname lastname email is_subscribed }
    }
  `);
  return data?.customer ?? null;
}

export async function getOrders(page: number) {
  const data = await customerQuery<{ customer: { orders: OrderPage } }>(
    `
    query AccountOrders($page: Int!) {
      customer {
        orders(pageSize: 10, currentPage: $page, ${NEWEST_FIRST}) {
          total_count
          page_info { total_pages }
          items { ${ORDER_SUMMARY_FIELDS} }
        }
      }
    }
  `,
    { page }
  );
  return data?.customer.orders ?? null;
}

const ORDER_ADDRESS_FIELDS =
  "firstname lastname company street city region postcode country_code telephone";

/** Null when signed out; `order` is undefined when it isn't this customer's. */
export async function getOrder(
  number: string
): Promise<{ order: OrderDetail | undefined } | null> {
  const data = await customerQuery<{
    customer: { orders: { items: OrderDetail[] } };
  }>(
    `
    query AccountOrder($number: String!) {
      customer {
        orders(filter: { number: { eq: $number } }, pageSize: 1) {
          items {
            number
            order_date
            status
            shipping_method
            shipping_address { ${ORDER_ADDRESS_FIELDS} }
            billing_address { ${ORDER_ADDRESS_FIELDS} }
            payment_methods { name }
            shipments { number tracking { title number } }
            items {
              id
              product_name
              product_sku
              product_url_key
              quantity_ordered
              product_sale_price { value currency }
              selected_options { label value }
              product {
                ${PRODUCT_FIELDS}
                ... on ConfigurableProduct {
                  configurable_options {
                    attribute_code attribute_uid label
                    values { uid label }
                  }
                }
              }
            }
            total {
              grand_total { value currency }
              subtotal_excl_tax { value currency }
              total_shipping { value currency }
              total_tax { value currency }
              discounts { label amount { value currency } }
            }
          }
        }
      }
    }
  `,
    { number }
  );
  return data && { order: data.customer.orders.items[0] };
}

export async function getAddresses() {
  const data = await customerQuery<{
    customer: { addresses: AccountAddress[] };
  }>(`
    query AccountAddresses {
      customer { addresses { ${ADDRESS_FIELDS} } }
    }
  `);
  return data?.customer.addresses ?? null;
}

export type CountryOption = {
  id: string;
  name: string;
  regions: { id: number; name: string }[];
  postcodeRequired: boolean;
};

/** Signed-in customer's addresses plus what the address form needs. */
export async function getAddressFormData() {
  const data = await customerQuery<{
    customer: Profile & { addresses: AccountAddress[] };
    countries: {
      id: string;
      full_name_locale?: string | null;
      available_regions?: { id: number; name: string }[] | null;
    }[];
    storeConfig: { optional_zip_countries?: string | null };
  }>(`
    query AccountAddressForm {
      customer { firstname lastname addresses { ${ADDRESS_FIELDS} } }
      countries { id full_name_locale available_regions { id name } }
      storeConfig { optional_zip_countries }
    }
  `);
  if (!data) return null;
  const optionalPostcode = (
    data.storeConfig.optional_zip_countries ?? ""
  ).split(",");
  const countries: CountryOption[] = data.countries
    .map((c) => ({
      id: c.id,
      name: c.full_name_locale ?? c.id,
      regions: c.available_regions ?? [],
      postcodeRequired: !optionalPostcode.includes(c.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { customer: data.customer, countries };
}

export type WishlistItem = { id: string; product: Product | null };

export async function getWishlist(page: number) {
  const data = await customerQuery<{
    customer: {
      wishlists: {
        items_count: number;
        items_v2: {
          items: WishlistItem[];
          page_info?: { total_pages: number } | null;
        };
      }[];
    };
  }>(
    `
    query AccountWishlist($page: Int!) {
      customer {
        wishlists {
          items_count
          items_v2(currentPage: $page, pageSize: 12) {
            items { id product { ${PRODUCT_FIELDS} } }
            page_info { total_pages }
          }
        }
      }
    }
  `,
    { page }
  );
  if (!data) return null;
  const list = data.customer.wishlists[0];
  return {
    count: list?.items_count ?? 0,
    items: list?.items_v2.items ?? [],
    totalPages: list?.items_v2.page_info?.total_pages ?? 1,
  };
}

export type CustomerReview = {
  summary: string;
  text: string;
  created_at: string;
  /** 0 to 100 */
  average_rating: number;
  product: { name: string; url_key: string } | null;
};

export async function getReviews(page: number) {
  const data = await customerQuery<{
    customer: {
      reviews: {
        items: CustomerReview[];
        page_info: { total_pages: number };
      };
    };
  }>(
    `
    query AccountReviews($page: Int!) {
      customer {
        reviews(currentPage: $page, pageSize: 10) {
          items {
            summary text created_at average_rating
            product { name url_key }
          }
          page_info { total_pages }
        }
      }
    }
  `,
    { page }
  );
  return data?.customer.reviews ?? null;
}

export type Download = {
  order_increment_id: string;
  date: string;
  status: string;
  remaining_downloads?: string | null;
  download_url?: string | null;
};

export async function getDownloads() {
  const data = await customerQuery<{
    customerDownloadableProducts: { items: Download[] | null } | null;
  }>(`
    query AccountDownloads {
      customerDownloadableProducts {
        items { order_increment_id date status remaining_downloads download_url }
      }
    }
  `);
  return data && (data.customerDownloadableProducts?.items ?? []);
}

export type SavedPayment = {
  public_hash: string;
  payment_method_code: string;
  type: string;
  /** JSON from the payment provider; the shape varies */
  details?: string | null;
};

export async function getPaymentMethods() {
  const data = await customerQuery<{
    customerPaymentTokens: { items: SavedPayment[] } | null;
  }>(`
    query AccountPaymentMethods {
      customerPaymentTokens {
        items { public_hash payment_method_code type details }
      }
    }
  `);
  return data && (data.customerPaymentTokens?.items ?? []);
}

export type MutationResult<T = unknown> =
  | { ok: true; jar: CookieJar; data: T }
  | {
      ok: false;
      reason: "signed-out" | "wrong-password" | "invalid" | "unknown";
      message: string;
    };

/** Run an operation as the customer behind this request's session. */
export async function customerMutation<T = unknown>(
  req: NextRequest,
  query: string,
  variables: Record<string, unknown> = {}
): Promise<MutationResult<T>> {
  const jar = sessionJar(req.cookies.get("PHPSESSID")?.value);
  const signedOut = {
    ok: false,
    reason: "signed-out",
    message: "Your session has ended. Sign in again to continue.",
  } as const;
  if (!jar) return signedOut;

  const { data, error } = await customerGraphql<T>(jar, query, variables);
  if (!error) return { ok: true, jar, data: data as T };
  if (isSignedOut(error)) return signedOut;

  switch (error.extensions?.category) {
    case "graphql-authentication":
      return { ok: false, reason: "wrong-password", message: error.message };
    case "graphql-already-exists":
      return {
        ok: false,
        reason: "invalid",
        message: "That email address can't be used. Try another one.",
      };
    case "graphql-authorization":
    case "graphql-input":
    case "graphql-no-such-entity":
      // Written for customers, e.g. the password strength rules
      return { ok: false, reason: "invalid", message: error.message };
    default:
      console.error("Magento account error:", error.message);
      return { ok: false, reason: "unknown", message: "" };
  }
}
