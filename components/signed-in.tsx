"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/account-session";
import { AuthShell } from "@/components/auth-form";
import { useCustomer } from "@/lib/customer";

/** Shows the sign-in or register form only to visitors who aren't signed in. */
export function SignedOutOnly({ children }: { children: ReactNode }) {
  const customer = useCustomer();

  // Not known until hydration: hold the space instead of flashing the form
  if (customer === undefined) {
    return <div className="min-h-[60vh]" aria-busy="true" />;
  }
  if (customer === null) return children;

  return (
    <AuthShell
      title="You're signed in"
      intro={`Signed in as ${customer.fullname || customer.firstname}.`}
    >
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/account" className="btn btn-primary">
          Go to my account
        </Link>
        <SignOutButton />
      </div>
    </AuthShell>
  );
}
