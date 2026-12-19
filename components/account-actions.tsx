"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart, type CartItem } from "@/lib/cart";
import { send } from "@/components/save-form";

const textButton = "text-link min-h-11 text-sm font-medium disabled:opacity-55";

/** Sends a DELETE and refreshes the page, asking first when `confirm` is set. */
export function RemoveButton({
  url,
  body,
  label,
  confirm,
  describe,
}: {
  url: string;
  body: Record<string, string>;
  /** Visible text, e.g. "Delete" */
  label: string;
  /** Question to answer before anything is removed */
  confirm?: string;
  /** What is being removed, for screen readers */
  describe: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    const result = await send(url, "DELETE", body);
    setBusy(false);
    setAsking(false);
    if (result.ok) router.refresh();
    else setError(result.error);
  }

  return (
    <div>
      {asking ? (
        <div role="group" aria-label={confirm}>
          <p className="text-sm">{confirm}</p>
          <div className="flex gap-5">
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className={`${textButton} text-danger`}
            >
              {busy ? "Removing…" : label}
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setAsking(false)}
              disabled={busy}
              className={textButton}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label={`${label} ${describe}`}
          onClick={() => (confirm ? setAsking(true) : remove())}
          disabled={busy}
          className={textButton}
        >
          {busy ? "Removing…" : label}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Adds ready-made cart lines, e.g. everything from a past order. */
export function AddLinesButton({
  lines,
  label,
  describe,
  skipped = [],
  className = "btn btn-primary",
}: {
  lines: CartItem[];
  label: string;
  describe?: string;
  /** Names of items that can't be added any more */
  skipped?: string[];
  className?: string;
}) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  return (
    <div>
      <button
        type="button"
        aria-label={describe && `${label}: ${describe}`}
        disabled={lines.length === 0}
        onClick={() => {
          lines.forEach(addItem);
          setAdded(true);
        }}
        className={className}
      >
        {label}
      </button>
      <div aria-live="polite" className="text-sm">
        {added && (
          <p className="mt-2">
            Added to your cart.{" "}
            <Link href="/cart" className="text-link font-semibold">
              View cart
            </Link>
          </p>
        )}
      </div>
      {skipped.length > 0 && (
        <p className="mt-2 max-w-sm text-sm text-muted">
          No longer available: {skipped.join(", ")}.
        </p>
      )}
    </div>
  );
}

export function NewsletterSwitch({ subscribed }: { subscribed: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(subscribed);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function change(next: boolean) {
    setChecked(next);
    setBusy(true);
    setMessage("");
    const result = await send("/api/account/newsletter", "PUT", {
      subscribed: next,
    });
    setBusy(false);
    if (result.ok) {
      setMessage(next ? "You're subscribed." : "You're unsubscribed.");
      router.refresh();
    } else {
      setChecked(!next);
      setMessage(result.error);
    }
  }

  return (
    <div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => change(e.target.checked)}
          className="size-5 accent-ink"
        />
        Email me the newsletter
      </label>
      <p aria-live="polite" className="text-sm text-muted">
        {message}
      </p>
    </div>
  );
}
