import Link from "next/link";
import { lineKey, useCart } from "@/lib/cart";
import { formatPrice } from "@/components/product-card";
import { QuantityStepper } from "@/components/quantity-stepper";

/** The editable list of cart items, shared by the cart page and the mini cart. */
export function CartLines({
  compact = false,
  onNavigate,
  onRemove,
}: {
  compact?: boolean;
  /** Called when a product link is followed */
  onNavigate?: () => void;
  /** Called after an item is removed, e.g. to move focus somewhere useful */
  onRemove?: () => void;
}) {
  const { items, updateQty, removeItem } = useCart();

  return (
    <ul
      className={`divide-y divide-line ${compact ? "" : "border-y border-line"}`}
    >
      {items.map((item) => (
        <li
          key={lineKey(item)}
          className={`flex gap-4 ${compact ? "py-5" : "py-6 sm:gap-6"}`}
        >
          <div
            className={`aspect-[4/5] shrink-0 self-start overflow-hidden bg-surface ${
              compact ? "w-20" : "w-24 sm:w-28"
            }`}
          >
            {item.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt="" className="product-photo" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex justify-between gap-4">
              <Link
                href={item.url}
                onClick={onNavigate}
                className="min-w-0 font-semibold hover:underline hover:underline-offset-4"
              >
                {item.name}
              </Link>
              <p className="shrink-0 font-semibold tabular-nums">
                {formatPrice(item.price.value * item.qty, item.price.currency)}
              </p>
            </div>
            {item.optionLabels?.map((label) => (
              <p key={label} className="mt-1 text-sm text-muted">
                {label}
              </p>
            ))}
            {item.qty > 1 && (
              <p className="mt-1 text-sm tabular-nums text-muted">
                {formatPrice(item.price.value, item.price.currency)} each
              </p>
            )}
            <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-4">
              <QuantityStepper
                value={item.qty}
                onChange={(qty) => updateQty(item, qty)}
                label={`Quantity of ${item.name}`}
              />
              <button
                type="button"
                onClick={() => {
                  removeItem(item);
                  onRemove?.();
                }}
                aria-label={`Remove ${item.name}`}
                className="text-link min-h-11 text-sm text-muted"
              >
                Remove
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
