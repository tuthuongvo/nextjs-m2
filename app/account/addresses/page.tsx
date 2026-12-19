import Link from "next/link";
import { Suspense } from "react";
import { getAddresses } from "@/lib/account";
import { RemoveButton } from "@/components/account-actions";
import {
  AccountSkeleton,
  AccountTitle,
  AddressLines,
  addressUses,
  EmptyState,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";

export default function AddressesPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Addresses />
    </Suspense>
  );
}

async function Addresses() {
  const addresses = await getAddresses();
  if (!addresses) return <SignInPrompt next="/account/addresses" />;
  const add = { href: "/account/addresses/new", label: "Add an address" };

  return (
    <>
      <AccountTitle
        action={
          addresses.length > 0 && (
            <Link href={add.href} className="btn btn-primary">
              {add.label}
            </Link>
          )
        }
      >
        Addresses
      </AccountTitle>
      {addresses.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => {
            const uses = addressUses(a);
            const describe = `address for ${a.firstname} ${a.lastname}, ${a.street[0]}`;
            return (
              <li key={a.uid} className="flex flex-col border border-line p-5">
                {uses && <p className="mb-2 text-sm text-muted">{uses}</p>}
                <AddressLines address={a} />
                <div className="mt-auto flex flex-wrap gap-x-6 pt-3">
                  <Link
                    href={`/account/addresses/${encodeURIComponent(a.uid)}`}
                    aria-label={`Edit ${describe}`}
                    className="text-link flex min-h-11 items-center text-sm font-medium"
                  >
                    Edit
                  </Link>
                  {/* Magento refuses to delete a default address */}
                  {!uses && (
                    <RemoveButton
                      url="/api/account/addresses"
                      body={{ uid: a.uid }}
                      label="Delete"
                      confirm="Delete this address?"
                      describe={describe}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState action={add}>
          Save an address to check out faster.
        </EmptyState>
      )}
    </>
  );
}
