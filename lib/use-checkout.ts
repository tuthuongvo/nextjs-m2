"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";

/** Moves the cart to Magento and sends the browser to its checkout. */
export function useCheckout() {
  const { items, clear } = useCart();
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Coming back from Magento with the back button can restore this page as it
  // was left, mid-checkout
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setCheckingOut(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function checkout() {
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

  return { checkout, checkingOut, error };
}
