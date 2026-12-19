import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getOrder, type OrderDetail, type OrderItem } from "@/lib/account";
import type { CartItem } from "@/lib/cart";
import {
  decodeConfigurableUid,
  mediaUrl,
  productUrl,
  type Money,
} from "@/lib/magento";
import { AddLinesButton } from "@/components/account-actions";
import {
  AccountSkeleton,
  AccountTitle,
  AddressLines,
  formatDate,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { formatPrice } from "@/components/product-card";

type Props = PageProps<"/account/orders/[number]">;

export default function OrderPage(props: Props) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Order {...props} />
    </Suspense>
  );
}

async function Order({ params }: Props) {
  const { number } = await params;
  if (!/^[\w-]{1,50}$/.test(number)) notFound();
  const result = await getOrder(number);
  if (!result) return <SignInPrompt next={`/account/orders/${number}`} />;
  const { order } = result;
  if (!order) notFound();

  const lines = order.items.map(toCartItem);
  const tracking = (order.shipments ?? []).flatMap((s) => s.tracking ?? []);

  return (
    <>
      <Link
        href="/account/orders"
        className="text-link inline-flex min-h-11 items-center text-sm"
      >
        All orders
      </Link>
      <AccountTitle
        subtitle={`${formatDate(order.order_date)}, ${order.status}`}
        action={
          <AddLinesButton
            label="Buy again"
            lines={lines.filter((l) => l !== null)}
            skipped={order.items
              .filter((_, i) => lines[i] === null)
              .map((i) => i.product_name)}
          />
        }
      >
        Order {order.number}
      </AccountTitle>
      <h2 className="sr-only">Items</h2>
      <ul className="divide-y divide-line border-y border-line">
        {order.items.map((i) => (
          <Item key={i.id} item={i} />
        ))}
      </ul>

      <Totals total={order.total} />

      <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2">
        {order.shipping_address && (
          <Info title="Shipping address">
            <AddressLines address={order.shipping_address} />
          </Info>
        )}
        {order.billing_address && (
          <Info title="Billing address">
            <AddressLines address={order.billing_address} />
          </Info>
        )}
        {order.shipping_method && (
          <Info title="Shipping">
            <p>{order.shipping_method}</p>
            {tracking.map((t, i) => (
              <p key={i} className="mt-1 [overflow-wrap:anywhere]">
                {t.title}
                {t.number && `: ${t.number}`}
              </p>
            ))}
          </Info>
        )}
        {!!order.payment_methods?.length && (
          <Info title="Payment">
            {order.payment_methods.map((p) => (
              <p key={p.name}>{p.name}</p>
            ))}
          </Info>
        )}
      </div>
    </>
  );
}

function money({ value, currency }: Money) {
  return formatPrice(value, currency);
}

function Item({ item }: { item: OrderItem }) {
  const url =
    item.product && item.product_url_key
      ? productUrl({ url_key: item.product_url_key })
      : null;
  return (
    <li className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-5">
      <div className="min-w-0">
        {url ? (
          <Link href={url} className="font-semibold hover:underline">
            {item.product_name}
          </Link>
        ) : (
          <p className="font-semibold">{item.product_name}</p>
        )}
        {item.selected_options?.map((o) => (
          <p key={o.label} className="mt-1 text-sm text-muted">
            {o.label}: {o.value}
          </p>
        ))}
        <p className="mt-1 text-sm text-muted">SKU {item.product_sku}</p>
      </div>
      <div className="text-right tabular-nums">
        <p className="font-semibold">
          {money({
            ...item.product_sale_price,
            value: item.product_sale_price.value * item.quantity_ordered,
          })}
        </p>
        <p className="mt-1 text-sm text-muted">
          {item.quantity_ordered} × {money(item.product_sale_price)}
        </p>
      </div>
    </li>
  );
}

function Totals({ total }: { total: OrderDetail["total"] }) {
  const rows: [string, string][] = [
    ["Subtotal", money(total.subtotal_excl_tax)],
    ...(total.discounts ?? []).map((d): [string, string] => [
      d.label || "Discount",
      `−${money({ ...d.amount, value: Math.abs(d.amount.value) })}`,
    ]),
    ["Shipping", money(total.total_shipping)],
    ["Tax", money(total.total_tax)],
  ];
  return (
    <dl className="ml-auto mt-6 grid w-full max-w-xs grid-cols-[1fr_auto] gap-y-2 tabular-nums">
      {rows.map(([label, value], i) => (
        <div key={i} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
      <dt className="border-t border-line pt-3 text-lg font-semibold">Total</dt>
      <dd className="border-t border-line pt-3 text-right text-lg font-semibold">
        {money(total.grand_total)}
      </dd>
    </dl>
  );
}

function Info({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The same product at today's price, or null when it can't be bought with one
 * click any more. Orders store option labels, so they're matched back to ids.
 */
function toCartItem(item: OrderItem): CartItem | null {
  const { product } = item;
  if (!product || product.stock_status === "OUT_OF_STOCK") return null;
  if (!["simple", "virtual", "configurable"].includes(product.type_id ?? "")) {
    return null;
  }

  const options = product.configurable_options ?? [];
  const selected = item.selected_options ?? [];
  if (product.type_id === "configurable" && options.length === 0) return null;
  const superAttribute: Record<string, string> = {};
  for (const o of options) {
    const label = selected.find((s) => s.label === o.label)?.value;
    const uid = o.values.find((v) => v.label === label)?.uid;
    if (!uid) return null;
    const { attributeId, valueIndex } = decodeConfigurableUid(uid);
    superAttribute[attributeId] = valueIndex;
  }

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    url: productUrl(product),
    image: mediaUrl(product.image?.url ?? product.thumbnail?.url),
    price: product.price_range.minimum_price.final_price,
    qty: item.quantity_ordered,
    superAttribute: options.length ? superAttribute : undefined,
    optionLabels: options.length
      ? selected.map((s) => `${s.label}: ${s.value}`)
      : undefined,
  };
}
