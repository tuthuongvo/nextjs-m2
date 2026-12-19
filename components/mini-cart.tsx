import Link from "next/link";
import { useEffect, useRef, type MouseEvent } from "react";
import { useCart } from "@/lib/cart";
import { useCheckout } from "@/lib/use-checkout";
import { CartLines } from "@/components/cart-lines";
import { BagIcon, CloseIcon } from "@/components/icons";
import { formatPrice } from "@/components/product-card";

/** The cart icon in the header, and the drawer it opens. */
export function MiniCart({ onOpen }: { onOpen?: () => void }) {
  const { items, count, subtotal, currency } = useCart();
  const { checkout, checkingOut, error } = useCheckout();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const close = () => dialog.current?.close();

  // The header survives navigation, so the back button would leave it open
  useEffect(() => {
    const onPopState = () => dialog.current?.close();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // A real link to /cart: opening it in a new tab still works
  function handleIconClick(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen?.();
    dialog.current?.showModal();
  }

  const countLabel = `${count} ${count === 1 ? "item" : "items"}`;

  return (
    <>
      <Link
        href="/cart"
        onClick={handleIconClick}
        aria-haspopup="dialog"
        aria-label={`Cart, ${countLabel}`}
        className="relative -mr-2.5 flex size-11 items-center justify-center hover:text-accent"
      >
        <BagIcon />
        {count > 0 && (
          <span className="absolute right-0 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>

      <dialog
        ref={dialog}
        aria-labelledby="mini-cart-title"
        className="drawer"
        // The panel fills the dialog, so a click on the dialog itself can only
        // come from the backdrop
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line py-2.5 pl-5 pr-2.5">
            <h2
              id="mini-cart-title"
              ref={title}
              tabIndex={-1}
              className="text-xl font-bold outline-none"
            >
              Your cart{" "}
              {count > 0 && (
                <span className="font-sans text-sm font-normal text-muted">
                  ({countLabel})
                </span>
              )}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close cart"
              className="flex size-11 items-center justify-center hover:text-accent"
            >
              <CloseIcon />
            </button>
          </div>

          {items.length > 0 ? (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
                <CartLines
                  compact
                  onNavigate={close}
                  onRemove={() => title.current?.focus()}
                />
              </div>
              <div className="border-t border-line p-5">
                <dl className="flex justify-between text-lg font-semibold">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">
                    {formatPrice(subtotal, currency)}
                  </dd>
                </dl>
                <p className="mt-1 text-sm text-muted">
                  Shipping and taxes are calculated at checkout.
                </p>
                {error && (
                  <p role="alert" className="mt-3 text-sm text-danger">
                    {error}
                  </p>
                )}
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={checkout}
                    disabled={checkingOut}
                    className="btn btn-primary"
                  >
                    {checkingOut ? "Preparing checkout…" : "Check out"}
                  </button>
                  <Link href="/cart" onClick={close} className="btn btn-outline">
                    View cart
                  </Link>
                </div>
              </div>
            </>
          ) : checkingOut ? (
            <p role="status" className="p-5 text-muted">
              Taking you to checkout…
            </p>
          ) : (
            <div className="p-5">
              <p className="text-muted">
                Your cart is empty. Find something to train in.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Link
                  href="/category/women"
                  onClick={close}
                  className="btn btn-primary"
                >
                  Shop women
                </Link>
                <Link
                  href="/category/men"
                  onClick={close}
                  className="btn btn-outline"
                >
                  Shop men
                </Link>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
