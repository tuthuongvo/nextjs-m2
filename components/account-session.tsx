"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-form";
import { forgetCustomer, signOut } from "@/lib/customer";

export function SignOutButton({
  redirectTo,
  className = "btn btn-outline",
}: {
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function handleSignOut() {
    setLeaving(true);
    try {
      await signOut();
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } finally {
      setLeaving(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={leaving}
      className={className}
    >
      {leaving ? "Signing out…" : "Sign out"}
    </button>
  );
}

/** Shown on account pages when Magento says nobody is signed in. */
export function SignInPrompt({ next = "/account" }: { next?: string }) {
  // The name cookie can outlive the Magento session: drop it so the header and
  // the sign-in page stop claiming the customer is signed in
  useEffect(forgetCustomer, []);

  return (
    <AuthShell
      title="Sign in to see your account"
      intro="Your orders, addresses and details are kept here."
    >
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="btn btn-primary"
        >
          Sign in
        </Link>
        <Link href="/register" className="btn btn-outline">
          Create an account
        </Link>
      </div>
    </AuthShell>
  );
}
