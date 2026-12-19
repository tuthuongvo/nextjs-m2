"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { AuthNav } from "@/components/auth-nav";
import { CloseIcon, MenuIcon } from "@/components/icons";
import { MiniCart } from "@/components/mini-cart";
import { NAV_LINKS } from "@/components/nav-links";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-white"
      onKeyDown={(e) => e.key === "Escape" && close()}
    >
      <div className="container-page flex h-16 items-center gap-2 md:gap-10">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
          className="-ml-2.5 flex size-11 items-center justify-center md:hidden"
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>

        <Link
          href="/"
          onClick={close}
          className="font-display text-xl font-extrabold tracking-tight"
        >
          M2<span className="text-accent">Store</span>
        </Link>

        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="flex h-16 items-center border-b-2 border-transparent pt-0.5 font-medium transition-colors hover:border-accent"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 md:gap-3">
          <Suspense fallback={null}>
            <AuthNav />
          </Suspense>
          <MiniCart onOpen={close} />
        </div>
      </div>

      {open && (
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="container-page border-t border-line py-2 md:hidden"
        >
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={close}
              className="flex min-h-14 items-center font-display text-2xl font-bold"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
