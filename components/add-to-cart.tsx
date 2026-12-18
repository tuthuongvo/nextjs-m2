"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, type CartItem } from "@/lib/cart";
import {
  decodeConfigurableUid,
  mediaUrl,
  productUrl,
  type ProductDetail,
} from "@/lib/magento";

export function AddToCart({ product }: { product: ProductDetail }) {
  const { addItem } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [added, setAdded] = useState(false);

  const options = useMemo(
    () => product.configurable_options ?? [],
    [product.configurable_options]
  );
  const isConfigurable = product.type_id === "configurable" && options.length > 0;

  const selectionComplete = useMemo(
    () => options.every((o) => selections[o.attribute_uid]),
    [options, selections]
  );

  const optionLabels = useMemo(() => {
    return options.map((o) => {
      const val = selections[o.attribute_uid];
      const label = o.values.find((v) => v.uid === val)?.label ?? "";
      return `${o.label}: ${label}`;
    });
  }, [options, selections]);

  const superAttribute = useMemo(() => {
    if (!isConfigurable) return undefined;
    const map: Record<string, string> = {};
    for (const o of options) {
      const uid = selections[o.attribute_uid];
      if (!uid) return undefined;
      const { attributeId, valueIndex } = decodeConfigurableUid(uid);
      map[attributeId] = valueIndex;
    }
    return map;
  }, [isConfigurable, options, selections]);

  function handleAdd() {
    if (isConfigurable && !selectionComplete) return;
    const item: Omit<CartItem, "qty"> = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      url: productUrl(product),
      image: mediaUrl(
        product.image?.url ?? product.thumbnail?.url ?? product.small_image?.url
      ),
      price: product.price_range.minimum_price.final_price,
      superAttribute,
      optionLabels: isConfigurable ? optionLabels : undefined,
    };
    addItem({ ...item, qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <div className="flex flex-col gap-4">
      {isConfigurable &&
        options.map((opt) => (
          <div key={opt.attribute_uid} className="flex flex-col gap-1">
            <label className="text-sm font-medium">{opt.label}</label>
            <select
              value={selections[opt.attribute_uid] ?? ""}
              onChange={(e) =>
                setSelections((s) => ({
                  ...s,
                  [opt.attribute_uid]: e.target.value,
                }))
              }
              className="w-full max-w-xs rounded-md border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">Choose {opt.label.toLowerCase()}</option>
              {opt.values.map((v) => (
                <option key={v.uid} value={v.uid}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        ))}

      <div className="flex items-center gap-3">
        <label className="text-sm font-medium">Qty</label>
        <input
          type="number"
          min={1}
          max={999}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
          className="w-20 rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
        />
        <button
          onClick={handleAdd}
          disabled={isConfigurable && !selectionComplete}
          className="rounded-md bg-orange-600 px-5 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {added ? "Added ✓" : "Add to Cart"}
        </button>
        <button
          onClick={() => router.push("/cart")}
          className="rounded-md border border-zinc-300 px-5 py-2 text-sm font-medium hover:bg-zinc-50"
        >
          View Cart
        </button>
      </div>
    </div>
  );
}
