"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserIcon } from "@/components/icons";
import { useCustomer } from "@/lib/customer";

export function AuthNav() {
  // The header never remounts: re-render on navigation to re-read the cookie
  usePathname();
  const customer = useCustomer();

  return (
    <Link
      href={customer ? "/account" : "/login"}
      aria-label={customer ? "My account" : "Sign in"}
      className="flex size-11 items-center justify-center gap-2 font-medium hover:text-accent md:w-auto"
    >
      <UserIcon />
      <span className="hidden max-w-40 truncate md:inline">
        {customer ? `Hi, ${customer.firstname}` : "Sign in"}
      </span>
    </Link>
  );
}
