"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { forgetCustomer, useCustomer } from "@/lib/customer";
import { send } from "@/components/save-form";

/** Saves a product to the wish list, signing the customer in first if needed. */
export function WishlistButton({ sku, path }: { sku: string; path: string }) {
  const router = useRouter();
  const customer = useCustomer();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");

  function signIn() {
    router.push(`/login?next=${encodeURIComponent(path)}`);
  }

  async function save() {
    if (!customer) return signIn();
    setState("saving");
    setError("");
    const result = await send("/api/account/wishlist", "POST", { sku });
    setState(result.ok ? "saved" : "idle");
    if (result.ok) return;
    if (result.status === 401) {
      forgetCustomer();
      signIn();
    } else {
      setError(result.error);
    }
  }

  return (
    <div aria-live="polite">
      {state === "saved" ? (
        <p className="py-2.5">
          Saved to your{" "}
          <Link href="/account/wishlist" className="text-link font-semibold">
            wish list
          </Link>
        </p>
      ) : (
        <button
          type="button"
          onClick={save}
          disabled={state === "saving"}
          className="text-link min-h-11 font-medium"
        >
          {state === "saving" ? "Saving…" : "Save to wish list"}
        </button>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
