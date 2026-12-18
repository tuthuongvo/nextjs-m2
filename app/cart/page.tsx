"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/components/product-card";

export default function CartPage() {
  const { items, subtotal, currency, updateQty, removeItem, clear } = useCart();
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCheckout() {
    setCheckingOut(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            id: i.id,
            qty: i.qty,
            superAttribute: i.superAttribute,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.redirect) {
        throw new Error(data.error ?? "Checkout failed");
      }
      // Items now live in the Magento guest session — clear local cart
      clear();
      window.location.href = data.redirect;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setCheckingOut(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Link href="/" className="mt-4 inline-block text-orange-600 hover:underline">
          Continue shopping →
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Shopping Cart</h1>

      <ul className="mt-6 divide-y divide-zinc-200 rounded-lg border border-zinc-200">
        {items.map((item) => (
          <li key={`${item.id}-${JSON.stringify(item.superAttribute ?? {})}`} className="flex gap-4 p-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded bg-zinc-100">
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
              )}
            </div>
            <div className="flex flex-1 flex-col">
              <Link href={item.url} className="font-medium hover:text-orange-600">
                {item.name}
              </Link>
              {item.optionLabels && item.optionLabels.length > 0 && (
                <p className="text-xs text-zinc-500">{item.optionLabels.join(" · ")}</p>
              )}
              <p className="text-xs text-zinc-400">SKU {item.sku}</p>
              <div className="mt-auto flex items-center gap-3 pt-2">
                <input
                  type="number"
                  min={0}
                  value={item.qty}
                  onChange={(e) => updateQty(item, Number(e.target.value))}
                  className="w-16 rounded border border-zinc-300 px-2 py-1 text-sm"
                />
                <button
                  onClick={() => removeItem(item)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
            <div className="text-right font-semibold">
              {formatPrice(item.price.value * item.qty, item.price.currency)}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-lg font-semibold">
          Subtotal: {formatPrice(subtotal, currency)}
        </p>
        <button
          onClick={handleCheckout}
          disabled={checkingOut}
          className="rounded-md bg-orange-600 px-6 py-2.5 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {checkingOut ? "Preparing checkout…" : "Checkout with Magento →"}
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-zinc-500">
        Checkout is handled by the Magento storefront (localhost:8090).
      </p>
    </div>
  );
}
