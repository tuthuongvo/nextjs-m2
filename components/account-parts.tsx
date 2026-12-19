import Link from "next/link";
import type { ReactNode } from "react";
import type { AccountAddress, OrderAddress, OrderSummary } from "@/lib/account";
import { formatPrice } from "@/components/product-card";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const countryNames = new Intl.DisplayNames("en", { type: "region" });

/** Magento dates are UTC, "YYYY-MM-DD HH:MM:SS". */
export function formatDate(value: string) {
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

export function AccountTitle({
  children,
  subtitle,
  action,
}: {
  children: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
          {children}
        </h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton mb-8 h-10 w-56" />
      <div className="skeleton h-28" />
      <div className="skeleton mt-4 h-28" />
    </div>
  );
}

export function EmptyState({
  children,
  action = { href: "/", label: "Start shopping" },
}: {
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="bg-surface p-6">
      <p>{children}</p>
      <Link href={action.href} className="btn btn-primary mt-5">
        {action.label}
      </Link>
    </div>
  );
}

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((o) => (
        <li key={o.number} className="py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <Link
              href={`/account/orders/${encodeURIComponent(o.number)}`}
              className="text-link font-semibold"
            >
              Order {o.number}
            </Link>
            <p className="font-semibold tabular-nums">
              {formatPrice(
                o.total.grand_total.value,
                o.total.grand_total.currency
              )}
            </p>
          </div>
          <p className="mt-1 text-sm text-muted">
            {formatDate(o.order_date)}, {o.status}
          </p>
          <ul className="mt-3 text-sm">
            {o.items.map((i, index) => (
              <li key={index} className="mt-1">
                {i.quantity_ordered} × {i.product_name}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Works for saved addresses and for the copies kept on orders. */
export function AddressLines({
  address: a,
}: {
  address: AccountAddress | OrderAddress;
}) {
  const region = typeof a.region === "string" ? a.region : a.region?.region;
  const lines = [
    a.company,
    ...a.street,
    [a.city, region, a.postcode].filter(Boolean).join(", "),
    a.country_code && countryNames.of(a.country_code),
    a.telephone,
  ].filter(Boolean);
  return (
    <address className="not-italic leading-relaxed [overflow-wrap:anywhere]">
      <span className="font-semibold">
        {a.firstname} {a.lastname}
      </span>
      {lines.map((line, index) => (
        <span key={index} className="block">
          {line}
        </span>
      ))}
    </address>
  );
}

export function addressUses(a: AccountAddress) {
  const uses = [
    a.default_shipping && "shipping",
    a.default_billing && "billing",
  ].filter(Boolean);
  return uses.length > 0 ? `Default ${uses.join(" and ")}` : null;
}
