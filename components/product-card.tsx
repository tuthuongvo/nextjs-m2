import Link from "next/link";
import { mediaUrl, productUrl, type Product } from "@/lib/magento";

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function ProductCard({ product }: { product: Product }) {
  const price = product.price_range.minimum_price.final_price;
  const image = mediaUrl(
    product.image?.url ?? product.thumbnail?.url ?? product.small_image?.url
  );
  return (
    <Link
      href={productUrl(product)}
      className="group flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white transition-shadow hover:shadow-md"
    >
      <div className="aspect-square bg-zinc-100">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.image?.label ?? product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-zinc-400">
            No image
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-zinc-900 group-hover:text-orange-600">
          {product.name}
        </h3>
        <p className="mt-auto text-sm font-semibold">
          {formatPrice(price.value, price.currency)}
        </p>
      </div>
    </Link>
  );
}

export { formatPrice };
