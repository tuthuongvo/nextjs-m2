import Link from "next/link";
import { Suspense } from "react";
import { getDownloads } from "@/lib/account";
import {
  AccountSkeleton,
  AccountTitle,
  EmptyState,
  formatDate,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";

export default function DownloadsPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Downloads />
    </Suspense>
  );
}

async function Downloads() {
  const downloads = await getDownloads();
  if (!downloads) return <SignInPrompt next="/account/downloads" />;

  return (
    <>
      <AccountTitle>Downloads</AccountTitle>
      {downloads.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {downloads.map((d, i) => (
            <li
              key={i}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5"
            >
              <div>
                <p className="font-semibold">
                  From{" "}
                  <Link
                    href={`/account/orders/${encodeURIComponent(d.order_increment_id)}`}
                    className="text-link"
                  >
                    order {d.order_increment_id}
                  </Link>
                </p>
                <p className="mt-1 text-sm text-muted">
                  {formatDate(d.date)}, {d.status}
                  {d.remaining_downloads &&
                    `, downloads left: ${d.remaining_downloads}`}
                </p>
              </div>
              {d.download_url && (
                // The file itself, served by Magento
                <a
                  href={d.download_url}
                  aria-label={`Download file from order ${d.order_increment_id}`}
                  className="btn btn-outline"
                >
                  Download
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>
          Files from downloadable products you buy will be here.
        </EmptyState>
      )}
    </>
  );
}
