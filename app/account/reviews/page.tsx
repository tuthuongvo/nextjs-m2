import Link from "next/link";
import { Suspense } from "react";
import { getReviews } from "@/lib/account";
import { productUrl } from "@/lib/magento";
import {
  AccountSkeleton,
  AccountTitle,
  EmptyState,
  formatDate,
} from "@/components/account-parts";
import { SignInPrompt } from "@/components/account-session";
import { Pagination, parsePage } from "@/components/pagination";

type Props = PageProps<"/account/reviews">;

export default function ReviewsPage(props: Props) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Reviews {...props} />
    </Suspense>
  );
}

async function Reviews({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const reviews = await getReviews(page);
  if (!reviews) return <SignInPrompt next="/account/reviews" />;

  return (
    <>
      <AccountTitle>Reviews</AccountTitle>
      {reviews.items.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {reviews.items.map((r, i) => (
            <li key={i} className="max-w-[65ch] py-5">
              {r.product && (
                <Link
                  href={productUrl(r.product)}
                  className="text-link text-sm"
                >
                  {r.product.name}
                </Link>
              )}
              <h2 className="mt-2 text-lg font-bold">{r.summary}</h2>
              <p className="mt-1 text-sm text-muted">
                {/* Magento rates out of 100; shoppers rate out of 5 */}
                {r.average_rating > 0 &&
                  `${Math.round(r.average_rating / 2) / 10} out of 5, `}
                {formatDate(r.created_at)}
              </p>
              <p className="mt-3 whitespace-pre-line">{r.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>You haven&apos;t reviewed anything yet.</EmptyState>
      )}
      <Pagination
        basePath="/account/reviews"
        current={page}
        total={reviews.page_info.total_pages}
      />
    </>
  );
}
