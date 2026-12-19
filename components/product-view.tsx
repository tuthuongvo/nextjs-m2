"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import {
  decodeConfigurableUid,
  productUrl,
  type ConfigurableOption,
  type Product,
} from "@/lib/magento";
import { QuantityStepper } from "@/components/quantity-stepper";
import { WishlistButton } from "@/components/wishlist-button";

export type ProductVariant = {
  valueUids: string[];
  inStock: boolean;
  images: string[];
};

type Props = {
  product: Pick<Product, "id" | "sku" | "name" | "url_key" | "price_range">;
  inStock: boolean;
  images: string[];
  options: ConfigurableOption[];
  variants: ProductVariant[];
  /** Title and price, rendered on the server */
  heading: ReactNode;
  /** Description, rendered (and sanitized) on the server */
  details: ReactNode;
};

export function ProductView({
  product,
  inStock,
  images,
  options,
  variants,
  heading,
  details,
}: Props) {
  const { addItem } = useCart();
  // Start on the color shown in the main photo
  const [selections, setSelections] = useState<Record<string, string>>(() => {
    const color = options.find((o) => o.attribute_code === "color");
    const shown = variants.find((v) => v.images[0] === images[0]);
    const value = color?.values.find((v) => shown?.valueUids.includes(v.uid));
    return color && value ? { [color.attribute_uid]: value.uid } : {};
  });
  const [imageIndex, setImageIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState<"idle" | "missing" | "added">("idle");

  const missing = options.filter((o) => !selections[o.attribute_uid]);

  /** Variants that match the current selections, with `override` applied. */
  function matching(override: Record<string, string> = {}) {
    const wanted = Object.values({ ...selections, ...override });
    return variants.filter((v) => wanted.every((u) => v.valueUids.includes(u)));
  }

  function isAvailable(option: ConfigurableOption, uid: string) {
    if (variants.length === 0) return true;
    return matching({ [option.attribute_uid]: uid }).some((v) => v.inStock);
  }

  const variantImages = options.length
    ? (matching().find((v) => v.images.length > 0)?.images ?? [])
    : [];
  const gallery = variantImages.length > 0 ? variantImages : images;
  // Keep the thumbnail strip for every color once one of them needs it, so
  // the main photo doesn't change size when switching colors
  const showThumbnails =
    images.length > 1 || variants.some((v) => v.images.length > 1);
  const mainImage = gallery[imageIndex] ?? gallery[0];
  const canBuy =
    inStock && (variants.length === 0 || matching().some((v) => v.inStock));

  function select(option: ConfigurableOption, uid: string) {
    setSelections((s) => ({ ...s, [option.attribute_uid]: uid }));
    setStatus("idle");
    if (option.attribute_code === "color") setImageIndex(0);
  }

  function handleAdd() {
    if (missing.length > 0) {
      setStatus("missing");
      return;
    }
    const superAttribute = Object.fromEntries(
      options.map((o) => {
        const { attributeId, valueIndex } = decodeConfigurableUid(
          selections[o.attribute_uid]
        );
        return [attributeId, valueIndex];
      })
    );
    const labels = options.map((o) => {
      const value = o.values.find((v) => v.uid === selections[o.attribute_uid]);
      return `${o.label}: ${value?.label ?? ""}`;
    });
    addItem({
      id: product.id,
      sku: product.sku,
      name: product.name,
      url: productUrl(product),
      image: gallery[0] ?? null,
      price: product.price_range.minimum_price.final_price,
      superAttribute: options.length ? superAttribute : undefined,
      optionLabels: options.length ? labels : undefined,
      qty,
    });
    setStatus("added");
  }

  return (
    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
      <div className="flex flex-col gap-3 lg:flex-row-reverse lg:self-start">
        <div className="aspect-[4/5] min-w-0 overflow-hidden bg-surface lg:flex-1">
          {mainImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mainImage} alt={product.name} className="product-photo" />
          ) : (
            <div className="flex h-full items-center justify-center text-muted">
              No image
            </div>
          )}
        </div>
        {showThumbnails && (
          <ul className="flex flex-wrap gap-3 lg:w-20 lg:flex-col lg:flex-nowrap">
            {gallery.map((src, i) => (
              <li key={src}>
                <button
                  type="button"
                  aria-label={`Show photo ${i + 1} of ${gallery.length}`}
                  aria-pressed={src === mainImage}
                  onClick={() => setImageIndex(i)}
                  className="block aspect-[4/5] w-16 overflow-hidden border-b-2 border-transparent bg-surface aria-pressed:border-ink lg:w-20"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="product-photo" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="md:sticky md:top-24 md:self-start">
        {heading}

        <div className="mt-8 flex flex-col gap-7">
          {options.map((o) => {
            const chosen = o.values.find(
              (v) => v.uid === selections[o.attribute_uid]
            );
            const isMissing = status === "missing" && !chosen;
            return (
              <fieldset key={o.attribute_uid}>
                <legend className="mb-3 text-sm">
                  <span className="font-semibold">{o.label}</span>{" "}
                  <span className={isMissing ? "text-danger" : "text-muted"}>
                    {chosen?.label ??
                      (isMissing ? `Choose a ${o.label.toLowerCase()}` : "")}
                  </span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {o.values.map((v) => {
                    const hex = v.swatch_data?.value;
                    const isColor = !!hex && /^#[0-9a-f]{3,8}$/i.test(hex);
                    const available = isAvailable(o, v.uid);
                    return (
                      <label
                        key={v.uid}
                        title={available ? v.label : `${v.label}, unavailable`}
                        className={`relative flex h-11 items-center justify-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                          isColor
                            ? "w-11 rounded-full border-2 border-transparent p-1 has-checked:border-ink"
                            : "min-w-12 rounded-sm border border-field px-3 has-checked:border-ink has-checked:bg-ink has-checked:text-white"
                        } ${available ? "cursor-pointer hover:border-ink" : "cursor-not-allowed opacity-35"}`}
                      >
                        <input
                          type="radio"
                          name={o.attribute_uid}
                          value={v.uid}
                          checked={v.uid === chosen?.uid}
                          disabled={!available}
                          onChange={() => select(o, v.uid)}
                          className="sr-only"
                        />
                        {isColor ? (
                          <>
                            <span
                              className="size-full rounded-full border border-black/20"
                              style={{ background: hex }}
                            />
                            <span className="sr-only">{v.label}</span>
                          </>
                        ) : (
                          <span className="text-sm font-medium">{v.label}</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          <div className="flex flex-wrap gap-3">
            <QuantityStepper value={qty} onChange={setQty} label="Quantity" />
            <button
              type="button"
              onClick={handleAdd}
              disabled={!canBuy}
              className="btn btn-primary flex-1"
            >
              {canBuy ? "Add to cart" : "Out of stock"}
            </button>
          </div>

          <div aria-live="polite" className="-mt-3 min-h-6">
            {status === "added" && (
              <p>
                Added to your cart.{" "}
                <Link href="/cart" className="text-link font-semibold">
                  View cart
                </Link>
              </p>
            )}
            {status === "missing" && missing.length > 0 && (
              <p className="text-danger">
                Choose a{" "}
                {missing.map((o) => o.label.toLowerCase()).join(" and a ")} to
                continue.
              </p>
            )}
          </div>
          <div className="-mt-6">
            <WishlistButton sku={product.sku} path={productUrl(product)} />
          </div>
        </div>

        {details}
      </div>
    </div>
  );
}
