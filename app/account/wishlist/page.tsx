import Link from "next/link";
import { Suspense } from "react";
import { getWishlist, type WishlistItem } from "@/lib/account";
import { mediaUrl, productUrl, type Product } from "@/lib/magento";
import { AddLinesButton, RemoveButton } from "@/components/account-actions";
import {
  AccountSkeleton,
  AccountTitle,
  EmptyState,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { Pagination, parsePage } from "@/components/pagination";
import { ProductCard } from "@/components/product-card";

type Props = PageProps<"/account/wishlist">;

export default function WishlistPage(props: Props) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Wishlist {...props} />
    </Suspense>
  );
}

async function Wishlist({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const wishlist = await getWishlist(page);
  if (!wishlist) return <SignInPrompt next="/account/wishlist" />;

  return (
    <>
      <AccountTitle>Wish list</AccountTitle>
      {wishlist.items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-3">
          {wishlist.items.map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <EmptyState>
          Nothing saved yet. Use &ldquo;Save to wish list&rdquo; on any product.
        </EmptyState>
      )}
      <Pagination
        basePath="/account/wishlist"
        current={page}
        total={wishlist.totalPages}
      />
    </>
  );
}

function Item({ item: { id, product } }: { item: WishlistItem }) {
  return (
    <li className="flex flex-col">
      {product ? (
        <ProductCard product={product} />
      ) : (
        <p className="text-muted">This product is no longer sold.</p>
      )}
      <div className="mt-auto flex flex-wrap gap-x-5 pt-2">
        {product && product.stock_status !== "OUT_OF_STOCK" && (
          <BuyAction product={product} />
        )}
        <RemoveButton
          url="/api/account/wishlist"
          body={{ itemId: id }}
          label="Remove"
          describe={product?.name ?? "product"}
        />
      </div>
    </li>
  );
}

function BuyAction({ product }: { product: Product }) {
  const className =
    "text-link flex min-h-11 items-center text-sm font-medium";
  if (product.type_id !== "simple" && product.type_id !== "virtual") {
    return (
      <Link
        href={productUrl(product)}
        aria-label={`Choose options for ${product.name}`}
        className={className}
      >
        Choose options
      </Link>
    );
  }
  return (
    <AddLinesButton
      label="Add to cart"
      describe={product.name}
      className={className}
      lines={[
        {
          id: product.id,
          sku: product.sku,
          name: product.name,
          url: productUrl(product),
          image: mediaUrl(product.image?.url ?? product.thumbnail?.url),
          price: product.price_range.minimum_price.final_price,
          qty: 1,
        },
      ]}
    />
  );
}
