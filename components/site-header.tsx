"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useCart } from "@/lib/cart";
import { AuthNav } from "@/components/auth-nav";

export function SiteHeader() {
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          M2<span className="text-orange-600">Store</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Suspense fallback={null}>
            <AuthNav />
          </Suspense>
          <Link href="/" className="hover:text-orange-600">
            Home
          </Link>
          <Link href="/category/what-is-new" className="hover:text-orange-600">
            What&apos;s New
          </Link>
          <Link href="/category/women" className="hover:text-orange-600">
            Women
          </Link>
          <Link href="/category/men" className="hover:text-orange-600">
            Men
          </Link>
          <Link
            href="/cart"
            className="relative rounded-md bg-orange-600 px-3 py-1.5 font-medium text-white hover:bg-orange-700"
          >
            Cart
            {count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-zinc-900 px-1 text-xs text-white">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
