import Link from "next/link";
import { mediaUrl, productUrl, type Product } from "@/lib/magento";

// Currency code always comes from Magento (price_range.final_price.currency /
// storeConfig.base_currency_code); only the display locale follows the visitor.
// Decimals follow the currency too: none for VND, two for USD.
function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(value);
}

export function Price({
  price,
}: {
  price: Product["price_range"]["minimum_price"];
}) {
  const { final_price: final, regular_price: regular } = price;
  if (!regular || regular.value <= final.value) {
    return <span>{formatPrice(final.value, final.currency)}</span>;
  }
  return (
    <>
      <span className="text-accent">
        <span className="sr-only">Sale price </span>
        {formatPrice(final.value, final.currency)}
      </span>{" "}
      <s className="font-normal text-muted">
        <span className="sr-only">Regular price </span>
        {formatPrice(regular.value, regular.currency)}
      </s>
    </>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const image = mediaUrl(
    product.image?.url ?? product.thumbnail?.url ?? product.small_image?.url
  );
  return (
    <Link href={productUrl(product)} className="group block">
      <div className="aspect-[4/5] overflow-hidden bg-surface">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className="product-photo transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            No image
          </div>
        )}
      </div>
      <h3 className="mt-3 font-medium leading-snug group-hover:underline group-hover:underline-offset-4">
        {product.name}
      </h3>
      <p className="mt-1 font-semibold tabular-nums">
        <Price price={product.price_range.minimum_price} />
      </p>
      {product.stock_status === "OUT_OF_STOCK" && (
        <p className="mt-1 text-sm text-muted">Out of stock</p>
      )}
    </Link>
  );
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4";

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className={GRID}>
      {products.map((p) => (
        <li key={p.id}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count }: { count: number }) {
  return (
    <div className={GRID} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[4/5]" />
          <div className="skeleton mt-3 h-5 w-3/4" />
          <div className="skeleton mt-2 h-5 w-16" />
        </div>
      ))}
    </div>
  );
}

export { formatPrice };
