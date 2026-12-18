"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Customer = { firstname: string; fullname: string };

function readCustomerCookie(): Customer | null {
  const match = document.cookie.match(/(?:^|;\s*)m2_customer=([^;]+)/);
  if (!match) return null;
  try {
    return JSON.parse(atob(match[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

export function AuthNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [customer, setCustomer] = useState<Customer | null>(null);

  // Re-read on every navigation — the header lives in the layout and does not
  // remount, so mount-only reading would show a stale sign-in state.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from cookie on route change
    setCustomer(readCustomerCookie());
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setCustomer(null);
    document.cookie = "m2_customer=; Path=/; Max-Age=0";
    router.refresh();
  }

  if (!customer) {
    return (
      <Link href="/login" className="hover:text-orange-600">
        Sign In
      </Link>
    );
  }

  return (
    <span className="flex items-center gap-3">
      <span className="text-zinc-600">Hi, {customer.firstname}</span>
      <button onClick={handleLogout} className="hover:text-orange-600">
        Logout
      </button>
    </span>
  );
}
