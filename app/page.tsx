import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  categoryAndDescendantUids,
  getCategories,
  getProducts,
} from "@/lib/magento";
import { ProductCard } from "@/components/product-card";

const FEATURED_CATEGORY_URL_KEYS = ["what-is-new", "women", "men", "gear"];

function FeaturedSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {Array.from({ length: 3 }).map((_, s) => (
        <section key={s} className="mb-12">
          <div className="mb-4 h-6 w-32 animate-pulse rounded bg-zinc-200" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] animate-pulse rounded-lg bg-zinc-100"
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <div>
      <section className="bg-zinc-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center">
          <h1 className="text-4xl font-bold tracking-tight">
            Next.js storefront on Magento 2
          </h1>
          <p className="mt-4 text-zinc-400">
            Products served via Magento GraphQL · checkout runs on the Magento
            storefront
          </p>
        </div>
      </section>

      <Suspense fallback={<FeaturedSkeleton />}>
        <FeaturedSections />
      </Suspense>
    </div>
  );
}

async function FeaturedSections() {
  await connection();
  const categories = await getCategories();
  const level2 = categories[0]?.children ?? [];

  const featured = await Promise.all(
    FEATURED_CATEGORY_URL_KEYS.map(async (urlKey) => {
      const cat = level2.find((c) => c.url_key === urlKey);
      if (!cat) return null;
      const products = await getProducts({
        categoryUids: categoryAndDescendantUids(cat),
        pageSize: 4,
      });
      return { category: cat, products: products.items };
    })
  );

  const sections = featured.filter(
    (s): s is NonNullable<typeof s> => s !== null && s.products.length > 0
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {sections.map(({ category, products }) => (
        <section key={category.uid} className="mb-12">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">{category.name}</h2>
            <Link
              href={`/category/${category.url_key}`}
              className="text-sm text-orange-600 hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
