import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  categoryAndDescendantUids,
  getCategoryByUrlKey,
  getProducts,
  leafCategories,
} from "@/lib/magento";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Pagination, parsePage } from "@/components/pagination";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-card";

type Params = { params: Promise<{ urlKey: string }> };
type SearchParams = { searchParams: Promise<{ page?: string }> };
type PageProps = Params & SearchParams;

const PAGE_SIZE = 12;

function CategorySkeleton() {
  return (
    <div className="container-page pt-4">
      <div className="skeleton h-9 w-40" />
      <div className="skeleton mb-10 mt-3 h-12 w-64" />
      <ProductGridSkeleton count={8} />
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
  const currentPage = parsePage(page);

  const category = await getCategoryByUrlKey(urlKey);
  if (!category) notFound();

  const products = await getProducts({
    categoryUids: categoryAndDescendantUids(category),
    pageSize: PAGE_SIZE,
    currentPage,
  });
  const totalPages = products.page_info?.total_pages ?? 1;
  const subcategories = (category.children ?? []).filter(
    (c) => leafCategories(c).length > 0
  );

  return (
    <div className="container-page pt-4">
      <Breadcrumbs
        items={(category.breadcrumbs ?? []).map((b) => ({
          href: `/category/${b.category_url_key}`,
          label: b.category_name,
        }))}
        current={category.name}
      />
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
          {category.name}
        </h1>
        <p className="text-muted">
          {products.total_count}{" "}
          {products.total_count === 1 ? "product" : "products"}
        </p>
      </div>

      {subcategories.length > 0 && (
        <nav aria-label="Subcategories" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {subcategories.map((c) => (
              <li key={c.uid}>
                <Link href={`/category/${c.url_key}`} className="chip">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-10">
        {products.items.length > 0 ? (
          <ProductGrid products={products.items} />
        ) : (
          <div className="bg-surface px-6 py-16 text-center">
            <p className="text-lg font-medium">No products here yet.</p>
            <Link href="/" className="btn btn-primary mt-6">
              Browse the store
            </Link>
          </div>
        )}
      </div>

      <Pagination
        basePath={`/category/${urlKey}`}
        current={currentPage}
        total={totalPages}
      />
    </div>
  );
}
