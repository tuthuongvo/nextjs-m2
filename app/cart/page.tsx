"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { useCheckout } from "@/lib/use-checkout";
import { CartLines } from "@/components/cart-lines";
import { formatPrice } from "@/components/product-card";

export default function CartPage() {
  const { items, hydrated, count, subtotal, currency } = useCart();
  const { checkout, checkingOut, error } = useCheckout();

  // The cart is cleared right before leaving for Magento: don't flash "empty"
  if (!hydrated || (checkingOut && items.length === 0)) {
    return (
      <div className="container-page pt-10" aria-busy="true">
        <h1 className="text-4xl font-extrabold tracking-tight">Your cart</h1>
        <p className="mt-6 text-muted" role="status">
          {checkingOut ? "Taking you to checkout…" : "Loading your cart…"}
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-page pt-10">
        <h1 className="text-4xl font-extrabold tracking-tight">
          Your cart is empty
        </h1>
        <p className="mt-4 text-muted">Find something to train in.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/category/women" className="btn btn-primary">
            Shop women
          </Link>
          <Link href="/category/men" className="btn btn-outline">
            Shop men
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page pt-10">
      <h1 className="text-4xl font-extrabold tracking-tight">Your cart</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <CartLines />

        <section
          aria-labelledby="summary"
          className="self-start bg-surface p-6 lg:sticky lg:top-24"
        >
          <h2 id="summary" className="text-xl font-bold">
            Summary
          </h2>
          <dl className="mt-5 flex justify-between text-lg font-semibold">
            <dt>
              Subtotal{" "}
              <span className="text-sm font-normal text-muted">
                ({count} {count === 1 ? "item" : "items"})
              </span>
            </dt>
            <dd className="tabular-nums">{formatPrice(subtotal, currency)}</dd>
          </dl>
          <p className="mt-2 text-sm text-muted">
            Shipping and taxes are calculated at checkout.
          </p>
          <button
            type="button"
            onClick={checkout}
            disabled={checkingOut}
            className="btn btn-primary mt-6 w-full"
          >
            {checkingOut ? "Preparing checkout…" : "Check out"}
          </button>
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
