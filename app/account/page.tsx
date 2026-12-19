import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getOverview } from "@/lib/account";
import {
  AccountSkeleton,
  AccountTitle,
  AddressLines,
  addressUses,
  EmptyState,
  OrderList,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const account = await getOverview();
  if (!account) return <SignInPrompt />;
  const { orders } = account;
  const defaults = account.addresses.filter(
    (a) => a.default_shipping || a.default_billing
  );

  return (
    <>
      <AccountTitle>Hi, {account.firstname}</AccountTitle>
      <div className="flex flex-col gap-14">
        <Section
          id="recent-orders"
          title="Recent orders"
          link={
            orders.total_count > orders.items.length
              ? {
                  href: "/account/orders",
                  label: `See all ${orders.total_count} orders`,
                }
              : undefined
          }
        >
          {orders.items.length > 0 ? (
            <OrderList orders={orders.items} />
          ) : (
            <EmptyState>You haven&apos;t ordered anything yet.</EmptyState>
          )}
        </Section>

        <Section
          id="default-addresses"
          title="Default addresses"
          link={{ href: "/account/addresses", label: "Manage addresses" }}
        >
          {defaults.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {defaults.map((a) => (
                <li key={a.uid} className="border border-line p-5">
                  <p className="mb-2 text-sm text-muted">{addressUses(a)}</p>
                  <AddressLines address={a} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">
              Set a default address to check out faster.
            </p>
          )}
        </Section>

        <Section
          id="your-details"
          title="Your details"
          link={{ href: "/account/details", label: "Edit details" }}
        >
          <p className="font-medium">
            {account.firstname} {account.lastname}
          </p>
          <p className="mt-1 [overflow-wrap:anywhere]">{account.email}</p>
          <p className="mt-1 text-sm text-muted">
            {account.is_subscribed
              ? "Subscribed to the newsletter"
              : "Not subscribed to the newsletter"}
          </p>
        </Section>
      </div>
    </>
  );
}

function Section({
  id,
  title,
  link,
  children,
}: {
  id: string;
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id={id} className="text-xl font-bold tracking-tight">
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            className="text-link flex min-h-11 items-center text-sm font-medium"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
