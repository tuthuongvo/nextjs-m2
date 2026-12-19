import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import DOMPurify from "isomorphic-dompurify";
import { getProductByUrlKey, mediaUrl, type ProductCategory } from "@/lib/magento";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Price, ProductGrid } from "@/components/product-card";
import { ProductView } from "@/components/product-view";

type Params = { params: Promise<{ urlKey: string }> };

function ProductSkeleton() {
  return (
    <div className="container-page pt-4" aria-hidden="true">
      <div className="skeleton mb-6 h-9 w-64" />
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <div className="skeleton aspect-[4/5]" />
        <div>
          <div className="skeleton h-11 w-3/4" />
          <div className="skeleton mt-4 h-7 w-24" />
          <div className="skeleton mt-10 h-11 w-48" />
          <div className="skeleton mt-8 h-12 w-full" />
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

/** The most specific category, preferring one that sits under a department. */
function primaryCategory(categories: ProductCategory[]) {
  return [...categories].sort(
    (a, b) =>
      (b.breadcrumbs?.length ?? 0) - (a.breadcrumbs?.length ?? 0) ||
      b.level - a.level
  )[0];
}

function toUrls(media: { url: string; disabled?: boolean }[]) {
  return media.filter((m) => !m.disabled).flatMap((m) => mediaUrl(m.url) ?? []);
}

async function ProductContent({ params }: Params) {
  const { urlKey } = await params;
  await connection();
  // Magento url_suffix ".html" may or may not be included in the route
  const product =
    (await getProductByUrlKey(urlKey)) ??
    (await getProductByUrlKey(urlKey.replace(/\.html$/, "")));
  if (!product) notFound();

  const mainImage = mediaUrl(
    product.image?.url ?? product.thumbnail?.url ?? product.small_image?.url
  );
  const gallery = toUrls(product.media_gallery ?? []);
  const images = gallery.length > 0 ? gallery : mainImage ? [mainImage] : [];

  const description =
    product.description?.html || product.short_description?.html;
  const cleanDescription = description ? DOMPurify.sanitize(description) : null;

  const category = primaryCategory(product.categories ?? []);
  const crumbs = category
    ? [
        ...(category.breadcrumbs ?? []).map((b) => ({
          href: `/category/${b.category_url_key}`,
          label: b.category_name,
        })),
        { href: `/category/${category.url_key}`, label: category.name },
      ]
    : [];
  const upsells = (product.upsell_products ?? []).slice(0, 4);

  return (
    <div className="container-page pt-4">
      <div className="mb-4">
        <Breadcrumbs items={crumbs} current={product.name} />
      </div>

      {/* Pass only what the client needs: the raw description stays here */}
      <ProductView
        key={product.id}
        product={{
          id: product.id,
          sku: product.sku,
          name: product.name,
          url_key: product.url_key,
          price_range: product.price_range,
        }}
        inStock={product.stock_status !== "OUT_OF_STOCK"}
        images={images}
        options={product.configurable_options ?? []}
        variants={(product.variants ?? []).map((v) => ({
          valueUids: v.attributes.map((a) => a.uid),
          inStock: v.product.stock_status === "IN_STOCK",
          images: toUrls(v.product.media_gallery),
        }))}
        heading={
          <>
            <h1 className="text-3xl font-bold tracking-tight lg:text-4xl">
              {product.name}
            </h1>
            <p className="mt-3 text-xl font-semibold tabular-nums">
              <Price price={product.price_range.minimum_price} />
            </p>
          </>
        }
        details={
          <section
            aria-labelledby="details"
            className="mt-6 border-t border-line pt-6"
          >
            <h2 id="details" className="mb-3 text-lg font-bold">
              Details
            </h2>
            {cleanDescription && (
              <div
                className="rich-text"
                dangerouslySetInnerHTML={{ __html: cleanDescription }}
              />
            )}
            <p className="mt-4 text-sm text-muted">SKU {product.sku}</p>
          </section>
        }
      />

      {upsells.length > 0 && (
        <section aria-labelledby="upsells" className="mt-20">
          <h2 id="upsells" className="mb-8 text-3xl font-bold tracking-tight">
            You may also like
          </h2>
          <ProductGrid products={upsells} />
        </section>
      )}
    </div>
  );
}
