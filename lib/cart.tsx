"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartItem = {
  /** Magento product entity id */
  id: string;
  sku: string;
  name: string;
  /** e.g. "/voyage-yoga-bag.html" */
  url: string;
  image?: string | null;
  price: { value: number; currency: string };
  qty: number;
  /** Configurable selections: super_attribute[attribute_id] = value_index */
  superAttribute?: Record<string, string>;
  /** Human readable selection labels, e.g. "Color: Black" */
  optionLabels?: string[];
};

type CartContextValue = {
  items: CartItem[];
  /** False until the saved cart has been read from localStorage */
  hydrated: boolean;
  count: number;
  subtotal: number;
  currency: string;
  addItem: (item: Omit<CartItem, "qty"> & { qty?: number }) => void;
  updateQty: (line: CartItem, qty: number) => void;
  removeItem: (line: CartItem) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "m2-cart";

/**
 * Set while the customer's last change was removing something. An empty cart is
 * normally refilled from the Magento session, which still holds the items after
 * a trip to checkout; this keeps items the customer removed from coming back.
 */
const REMOVED_KEY = "m2-cart-removed";

function setRemovedByCustomer(removed: boolean) {
  try {
    if (removed) localStorage.setItem(REMOVED_KEY, "1");
    else localStorage.removeItem(REMOVED_KEY);
  } catch {
    // storage unavailable: the cart just isn't remembered
  }
}

function wasRemovedByCustomer() {
  try {
    return localStorage.getItem(REMOVED_KEY) !== null;
  } catch {
    return false;
  }
}

/** Signing in switches to another Magento cart, which may be restored again. */
export function allowCartRestore() {
  setRemovedByCustomer(false);
}

/** Uniquely identify a line: product id + selected options */
function lineKey(item: CartItem): string {
  const opts = item.superAttribute
    ? Object.entries(item.superAttribute)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join("&")
    : "";
  return `${item.id}|${opts}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // ignore corrupted cart
    }
    setHydrated(true);
  }, []);

  // Restore cart from the Magento guest session (PHPSESSID cookie) when the
  // local cart is empty — e.g. after returning from Magento checkout — unless
  // the customer emptied it.
  const restoreFromMagento = useCallback(() => {
    if (wasRemovedByCustomer()) return;
    fetch("/api/cart")
      .then((r) => r.json())
      .then((data) => {
        if (
          Array.isArray(data.items) &&
          data.items.length > 0 &&
          !wasRemovedByCustomer()
        ) {
          setItems((prev) => (prev.length === 0 ? data.items : prev));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated || items.length > 0) return;
    restoreFromMagento();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once after hydration
  }, [hydrated]);

  // bfcache: coming back from Magento checkout restores the page without
  // re-running effects — refetch the Magento cart on pageshow.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) restoreFromMagento();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [restoreFromMagento]);

  useEffect(() => {
    if (hydrated) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  }, [items, hydrated]);

  const addItem = useCallback((item: Omit<CartItem, "qty"> & { qty?: number }) => {
    const qty = item.qty ?? 1;
    setRemovedByCustomer(false);
    setItems((prev) => {
      const key = lineKey(item as CartItem);
      const idx = prev.findIndex((i) => lineKey(i) === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { ...item, qty } as CartItem];
    });
  }, []);

  const updateQty = useCallback((line: CartItem, qty: number) => {
    const key = lineKey(line);
    if (qty <= 0) setRemovedByCustomer(true);
    setItems((prev) =>
      qty <= 0
        ? prev.filter((i) => lineKey(i) !== key)
        : prev.map((i) => (lineKey(i) === key ? { ...i, qty } : i))
    );
  }, []);

  const removeItem = useCallback((line: CartItem) => {
    const key = lineKey(line);
    setRemovedByCustomer(true);
    setItems((prev) => prev.filter((i) => lineKey(i) !== key));
  }, []);

  // The items moved to Magento for checkout, so they may come back
  const clear = useCallback(() => {
    setRemovedByCustomer(false);
    setItems([]);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((n, i) => n + i.qty, 0);
    const subtotal = items.reduce((n, i) => n + i.qty * i.price.value, 0);
    const currency = items[0]?.price.currency ?? "USD";
    return { items, hydrated, count, subtotal, currency, addItem, updateQty, removeItem, clear };
  }, [items, hydrated, addItem, updateQty, removeItem, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

export { lineKey };
