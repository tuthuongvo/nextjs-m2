import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import DOMPurify from "isomorphic-dompurify";
import { getProductByUrlKey, mediaUrl } from "@/lib/magento";
import { AddToCart } from "@/components/add-to-cart";
import { formatPrice } from "@/components/product-card";

type Params = { params: Promise<{ urlKey: string }> };

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-10 md:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-lg bg-zinc-100" />
        <div className="flex flex-col gap-4">
          <div className="h-4 w-24 animate-pulse rounded bg-zinc-200" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-zinc-200" />
          <div className="h-7 w-28 animate-pulse rounded bg-zinc-200" />
          <div className="mt-4 h-10 w-full max-w-xs animate-pulse rounded bg-zinc-100" />
          <div className="h-10 w-48 animate-pulse rounded bg-zinc-100" />
        </div>
      </div>
    </div>
  );
}

export default function ProductPage(props: Params) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent {...props} />
    </Suspense>
  );
}

async function ProductContent({ params }: Params) {
  const { urlKey } = await params;
  await connection();
  // Magento url_suffix ".html" may or may not be included in the route
  const product =
    (await getProductByUrlKey(urlKey)) ??
    (await getProductByUrlKey(urlKey.replace(/\.html$/, "")));
  if (!product) notFound();

  const price = product.price_range.minimum_price;
  const image = mediaUrl(
    product.image?.url ?? product.thumbnail?.url ?? product.small_image?.url
  );
  const description = product.description?.html ?? product.short_description?.html;
  const cleanDescription = description ? DOMPurify.sanitize(description) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-10 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-lg bg-zinc-100">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-zinc-400">
              No image
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              SKU {product.sku}
            </p>
            <h1 className="mt-1 text-3xl font-bold">{product.name}</h1>
            <p className="mt-2 text-2xl font-semibold">
              {formatPrice(price.final_price.value, price.final_price.currency)}
            </p>
          </div>

          <AddToCart product={product} />

          {cleanDescription && (
            <div
              className="prose prose-sm mt-4 max-w-none text-zinc-600"
              dangerouslySetInnerHTML={{ __html: cleanDescription }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
