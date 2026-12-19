"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { SignOutButton } from "@/components/account-session";
import { useCustomer } from "@/lib/customer";

const SECTIONS = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/wishlist", label: "Wish list" },
  { href: "/account/reviews", label: "Reviews" },
  { href: "/account/downloads", label: "Downloads" },
  { href: "/account/payment-methods", label: "Payment methods" },
  { href: "/account/details", label: "Details" },
];

const linkClass =
  "flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 border-transparent px-3 hover:border-ink aria-[current]:border-accent aria-[current]:font-semibold md:border-b-0 md:border-l-2";

/** The account menu beside the page; just the page when signed out. */
export function AccountFrame({ children }: { children: ReactNode }) {
  const signedOut = useCustomer() === null;

  return (
    <div
      className={
        signedOut
          ? ""
          : "container-page grid gap-8 pt-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-12 md:pt-10 lg:gap-16"
      }
    >
      {!signedOut && (
        <nav
          aria-label="My account"
          className="-mx-4 flex min-w-0 overflow-x-auto border-b border-line px-1 md:mx-0 md:flex-col md:self-start md:overflow-visible md:border-b-0 md:px-0"
        >
          <Suspense fallback={<SectionLinks />}>
            <CurrentSectionLinks />
          </Suspense>
          <SignOutButton
            redirectTo="/"
            className={`${linkClass} text-muted md:mt-4`}
          />
        </nav>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function CurrentSectionLinks() {
  const pathname = usePathname();
  // "Orders" stays current on a single order's page
  const current = SECTIONS.findLast(
    (s) => pathname === s.href || pathname.startsWith(`${s.href}/`)
  );
  return <SectionLinks current={current?.href} />;
}

function SectionLinks({ current }: { current?: string }) {
  const currentLink = useRef<HTMLAnchorElement>(null);

  // On small screens the menu scrolls sideways: bring the current page into view
  useEffect(() => {
    const link = currentLink.current;
    const nav = link?.closest("nav");
    if (!link || !nav) return;
    nav.scrollLeft =
      link.offsetLeft - nav.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [current]);

  return SECTIONS.map((s) => (
    <Link
      key={s.href}
      href={s.href}
      ref={s.href === current ? currentLink : undefined}
      aria-current={s.href === current ? "page" : undefined}
      className={linkClass}
    >
      {s.label}
    </Link>
  ));
}
