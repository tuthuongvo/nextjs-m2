export const MAGENTO_BASE_URL =
  process.env.MAGENTO_BASE_URL ?? "http://localhost:8090";

export const MAGENTO_GRAPHQL_URL =
  process.env.MAGENTO_GRAPHQL_URL ?? `${MAGENTO_BASE_URL}/graphql`;

export type Money = { value: number; currency: string };

export type Product = {
  id: string;
  sku: string;
  name: string;
  url_key: string;
  url_suffix: string;
  type_id?: string;
  stock_status?: string;
  price_range: {
    minimum_price: {
      final_price: Money;
      regular_price?: Money;
    };
  };
  image?: { url: string; label?: string } | null;
  thumbnail?: { url: string } | null;
  small_image?: { url: string } | null;
};

export type ConfigurableOptionValue = {
  uid: string;
  label: string;
  /** Hex color for color swatches, plain text otherwise */
  swatch_data?: { value?: string | null } | null;
};

export type ConfigurableOption = {
  attribute_code: string;
  attribute_uid: string;
  label: string;
  values: ConfigurableOptionValue[];
};

export type ProductDetail = Product & {
  description?: { html: string } | null;
  short_description?: { html: string } | null;
  configurable_options?: ConfigurableOption[] | null;
  media_gallery?: { url: string; disabled?: boolean }[] | null;
  categories?: ProductCategory[] | null;
  upsell_products?: Product[] | null;
  variants?:
    | {
        attributes: { uid: string }[];
        product: { stock_status: string; media_gallery: { url: string }[] };
      }[]
    | null;
};

export type ProductCategory = {
  name: string;
  url_key: string;
  level: number;
  breadcrumbs?: CategoryBreadcrumb[] | null;
};

export type CategoryBreadcrumb = {
  category_name: string;
  category_url_key: string;
};

/** uid looks like base64("configurable/{attribute_id}/{value_index}") */
export function decodeConfigurableUid(uid: string): {
  attributeId: string;
  valueIndex: string;
} {
  try {
    const decoded = atob(uid);
    const parts = decoded.split("/");
    return { attributeId: parts[1] ?? "", valueIndex: parts[2] ?? "" };
  } catch {
    return { attributeId: "", valueIndex: "" };
  }
}

async function graphql<T>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const res = await fetch(MAGENTO_GRAPHQL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Magento GraphQL error: ${res.status}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`Magento GraphQL: ${json.errors[0].message}`);
  }
  return json.data as T;
}

export const PRODUCT_FIELDS = `
  id
  sku
  name
  url_key
  url_suffix
  type_id
  stock_status
  price_range {
    minimum_price {
      final_price { value currency }
      regular_price { value currency }
    }
  }
  image { url label }
  thumbnail { url }
  small_image { url }
`;

export type CategoryNode = {
  uid: string;
  name: string;
  url_key: string | null;
  level: number;
  product_count?: number;
  breadcrumbs?: CategoryBreadcrumb[] | null;
  children?: CategoryNode[];
};

/** Deepest categories under a node that actually hold products. */
export function leafCategories(node: CategoryNode): CategoryNode[] {
  if (!node.children?.length) return node.product_count ? [node] : [];
  return node.children.flatMap(leafCategories);
}

/** All uids of a category node and its descendants (products live in leaves). */
export function categoryAndDescendantUids(node: CategoryNode): string[] {
  const uids = [node.uid];
  for (const child of node.children ?? []) {
    uids.push(...categoryAndDescendantUids(child));
  }
  return uids;
}

const CATEGORY_TREE_FIELDS = `
  uid
  name
  url_key
  level
  product_count
  children {
    uid
    name
    url_key
    level
    product_count
    children {
      uid
      name
      url_key
      level
      product_count
      children {
        uid
        name
        url_key
        level
        product_count
      }
    }
  }
`;

export async function getCategories() {
  const data = await graphql<{ categories: { items: CategoryNode[] } }>(`
    query {
      categories {
        items {
          ${CATEGORY_TREE_FIELDS}
        }
      }
    }
  `);
  return data.categories.items;
}

export async function getProducts(opts: {
  categoryUids?: string[];
  search?: string;
  pageSize?: number;
  currentPage?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (opts.categoryUids?.length) {
    filter.category_uid = { in: opts.categoryUids };
  }
  const data = await graphql<{
    products: {
      total_count: number;
      page_info?: { total_pages: number; current_page: number };
      items: Product[];
    };
  }>(
    `
    query GetProducts($search: String, $filter: ProductAttributeFilterInput, $pageSize: Int, $currentPage: Int) {
      products(search: $search, filter: $filter, pageSize: $pageSize, currentPage: $currentPage) {
        total_count
        page_info { total_pages current_page }
        items {
          ${PRODUCT_FIELDS}
        }
      }
    }
  `,
    {
      search: opts.search ?? undefined,
      filter: Object.keys(filter).length ? filter : undefined,
      pageSize: opts.pageSize ?? 12,
      currentPage: opts.currentPage ?? 1,
    }
  );
  return data.products;
}

/** The first `perCategory` products of each category, in one request. */
export async function getFirstProducts(uids: string[], perCategory: number) {
  if (uids.length === 0) return [];
  const data = await graphql<Record<string, { items: Product[] }>>(
    `
    query FirstProducts(${uids.map((_, i) => `$u${i}: String`).join(", ")}, $pageSize: Int) {
      ${uids
        .map(
          (_, i) => `c${i}: products(filter: { category_uid: { eq: $u${i} } }, pageSize: $pageSize) {
        items { ${PRODUCT_FIELDS} }
      }`
        )
        .join("\n")}
    }
  `,
    {
      ...Object.fromEntries(uids.map((uid, i) => [`u${i}`, uid])),
      pageSize: perCategory,
    }
  );
  return uids.map((_, i) => data[`c${i}`].items);
}

export async function getCategoryByUrlKey(urlKey: string) {
  const data = await graphql<{
    categories: { items: CategoryNode[] };
  }>(
    `
    query GetCategory($urlKey: String!) {
      categories(filters: { url_key: { eq: $urlKey } }) {
        items {
          ${CATEGORY_TREE_FIELDS}
          breadcrumbs { category_name category_url_key }
        }
      }
    }
  `,
    { urlKey }
  );
  return data.categories.items[0] ?? null;
}

export async function getProductByUrlKey(urlKey: string) {
  const data = await graphql<{ products: { items: ProductDetail[] } }>(
    `
    query GetProduct($urlKey: String!) {
      products(filter: { url_key: { eq: $urlKey } }, pageSize: 1) {
        items {
          ${PRODUCT_FIELDS}
          description { html }
          short_description { html }
          media_gallery { url disabled }
          categories {
            name
            url_key
            level
            breadcrumbs { category_name category_url_key }
          }
          upsell_products { ${PRODUCT_FIELDS} }
          ... on ConfigurableProduct {
            configurable_options {
              attribute_code
              attribute_uid
              label
              values {
                uid
                label
                swatch_data { value }
              }
            }
            variants {
              attributes { uid }
              product { stock_status media_gallery { url } }
            }
          }
        }
      }
    }
  `,
    { urlKey }
  );
  return data.products.items[0] ?? null;
}

/**
 * Point Magento media URLs at MAGENTO_BASE_URL directly. Using the IP/host
 * literal avoids the localhost -> ::1 resolution issue (Docker only binds
 * IPv4) and <img> tags don't need CORS anyway.
 */
export function mediaUrl(url?: string | null) {
  if (!url) return url ?? null;
  const idx = url.indexOf("/media/");
  if (idx < 0) return url;
  const base =
    process.env.NEXT_PUBLIC_MAGENTO_BASE_URL ??
    process.env.MAGENTO_BASE_URL ??
    "http://127.0.0.1:8090";
  return `${base}${url.slice(idx)}`;
}

export function productUrl(p: { url_key: string }) {
  return `/product/${p.url_key}`;
}
