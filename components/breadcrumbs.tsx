import Link from "next/link";

export function Breadcrumbs({
  items,
  current,
}: {
  items: { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2">
        {[{ href: "/", label: "Home" }, ...items].map((i) => (
          <li key={i.href} className="flex items-center gap-2">
            <Link href={i.href} className="py-2 hover:text-ink hover:underline">
              {i.label}
            </Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page" className="py-2 text-ink">
          {current}
        </li>
      </ol>
    </nav>
  );
}
