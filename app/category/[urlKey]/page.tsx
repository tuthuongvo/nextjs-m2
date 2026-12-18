import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  categoryAndDescendantUids,
  getCategoryByUrlKey,
  getProducts,
} from "@/lib/magento";
import { ProductCard } from "@/components/product-card";

type Params = { params: Promise<{ urlKey: string }> };
type SearchParams = { searchParams: Promise<{ page?: string }> };
type PageProps = Params & SearchParams;

function CategorySkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="h-8 w-48 animate-pulse rounded bg-zinc-200" />
      <div className="mt-2 h-4 w-32 animate-pulse rounded bg-zinc-100" />
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[3/4] animate-pulse rounded-lg bg-zinc-100"
          />
        ))}
      </div>
    </div>
  );
}

export default function CategoryPage(props: PageProps) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryContent {...props} />
    </Suspense>
  );
}

async function CategoryContent({ params, searchParams }: PageProps) {
  const { urlKey } = await params;
  const { page } = await searchParams;
  await connection();
  const currentPage = Math.max(1, Number(page) || 1);

  const category = await getCategoryByUrlKey(urlKey);
  if (!category) notFound();

  const products = await getProducts({
    categoryUids: categoryAndDescendantUids(category),
    pageSize: 12,
    currentPage,
  });
  const totalPages = products.page_info?.total_pages ?? 1;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">{category.name}</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {products.total_count} products
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {products.items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>

      {totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2 text-sm">
          {currentPage > 1 && (
            <Link
              href={`/category/${urlKey}?page=${currentPage - 1}`}
              className="rounded border border-zinc-300 px-3 py-1 hover:bg-zinc-50"
            >
              ← Prev
            </Link>
          )}
          <span className="px-2 text-zinc-500">
            Page {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={`/category/${urlKey}?page=${currentPage + 1}`}
              className="rounded border border-zinc-300 px-3 py-1 hover:bg-zinc-50"
            >
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
