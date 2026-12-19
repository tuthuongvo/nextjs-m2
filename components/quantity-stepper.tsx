import { useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";

/** Matches the per-line limit enforced by /api/checkout */
const MAX_QTY = 999;

export function QuantityStepper({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (qty: number) => void;
  label: string;
}) {
  // While typing, keep the raw text so clearing the field doesn't change the cart
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const n = Math.floor(Number(draft));
    if (draft.trim() && n >= 1) onChange(Math.min(MAX_QTY, n));
    setDraft(null);
  }

  const button =
    "flex size-11 items-center justify-center hover:bg-surface disabled:cursor-not-allowed disabled:text-field";

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-12 items-center rounded-sm border border-field"
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={button}
      >
        <MinusIcon />
      </button>
      <input
        inputMode="numeric"
        aria-label="Quantity"
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="h-11 w-10 text-center font-medium tabular-nums"
      />
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= MAX_QTY}
        onClick={() => onChange(value + 1)}
        className={button}
      >
        <PlusIcon />
      </button>
    </div>
  );
}
