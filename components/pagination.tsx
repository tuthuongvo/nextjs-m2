import Link from "next/link";

/** `?page=` from the URL as a page number of at least 1. */
export function parsePage(page: string | string[] | undefined) {
  return Math.max(1, Math.floor(Number(page)) || 1);
}

export function Pagination({
  basePath,
  current,
  total,
}: {
  basePath: string;
  current: number;
  total: number;
}) {
  if (total <= 1) return null;
  // First, last, and the pages around the current one; gaps become an ellipsis
  const pages = Array.from({ length: total }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === total || Math.abs(p - current) <= 1
  );
  const href = (p: number) => (p === 1 ? basePath : `${basePath}?page=${p}`);
  const box =
    "flex h-11 min-w-11 items-center justify-center rounded-sm px-3 tabular-nums";

  return (
    <nav
      aria-label="Pagination"
      className="mt-16 flex flex-wrap items-center justify-center gap-1"
    >
      {current > 1 && (
        <Link href={href(current - 1)} className={`${box} hover:bg-surface`}>
          Previous
        </Link>
      )}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1] > 1 && (
            <span aria-hidden="true" className="px-1 text-muted">
              …
            </span>
          )}
          <Link
            href={href(p)}
            aria-label={`Page ${p}`}
            aria-current={p === current ? "page" : undefined}
            className={`${box} ${p === current ? "bg-ink font-semibold text-white" : "hover:bg-surface"}`}
          >
            {p}
          </Link>
        </span>
      ))}
      {current < total && (
        <Link href={href(current + 1)} className={`${box} hover:bg-surface`}>
          Next
        </Link>
      )}
    </nav>
  );
}
