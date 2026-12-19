import Link from "next/link";
import { NAV_LINKS } from "@/components/nav-links";

const LINKS = [
  ...NAV_LINKS,
  { href: "/cart", label: "Cart" },
  { href: "/account", label: "My account" },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-ink text-white">
      <div className="container-page flex flex-col gap-8 py-12 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-display text-2xl font-extrabold tracking-tight">
            M2Store
          </p>
          <p className="mt-2 max-w-sm text-sm text-white/75">
            An open-source Next.js storefront with checkout powered by Magento 2.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="flex min-h-11 items-center text-sm hover:underline"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
