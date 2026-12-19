import Link from "next/link";
import { cache, Suspense } from "react";
import { connection } from "next/server";
import {
  getCategories,
  getFirstProducts,
  leafCategories,
  mediaUrl,
} from "@/lib/magento";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-card";

const FEATURED_CATEGORY_URL_KEYS = ["women", "men", "gear"];
const PRODUCTS_PER_SECTION = 4;

/** One varied row per department: products spread across its subcategories. */
const getSections = cache(async () => {
  await connection();
  const departments = (await getCategories())[0]?.children ?? [];

  const sections = await Promise.all(
    FEATURED_CATEGORY_URL_KEYS.map(async (urlKey) => {
      const category = departments.find((c) => c.url_key === urlKey);
      if (!category) return null;
      const leaves = leafCategories(category);
      const sources = leaves.slice(0, PRODUCTS_PER_SECTION);
      const perCategory = Math.ceil(PRODUCTS_PER_SECTION / (sources.length || 1));
      const groups = await getFirstProducts(
        sources.map((c) => c.uid),
        perCategory
      );
      // First product of every subcategory, then the second ones, and so on
      const mixed = Array.from({ length: perCategory }).flatMap((_, i) =>
        groups.flatMap((g) => g[i] ?? [])
      );
      const products = [...new Map(mixed.map((p) => [p.id, p])).values()].slice(
        0,
        PRODUCTS_PER_SECTION
      );
      return { category, leaves, products };
    })
  );
  return sections.filter((s) => s !== null && s.products.length > 0) as NonNullable<
    (typeof sections)[number]
  >[];
});

export default function Home() {
  return (
    <>
      <section className="overflow-hidden bg-surface">
        <div className="container-page grid items-center gap-8 pt-12 md:min-h-[30rem] md:grid-cols-[5fr_7fr] md:pt-0">
          <div className="md:py-16">
            <h1 className="text-5xl font-extrabold leading-[0.98] tracking-tight lg:text-7xl">
              Kit for every session
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted">
              Shorts, tops, jackets and bags for women and men, from the first
              stretch to the last rep.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/category/women" className="btn btn-primary">
                Shop women
              </Link>
              <Link href="/category/men" className="btn btn-outline">
                Shop men
              </Link>
            </div>
          </div>
          <div className="grid h-60 grid-cols-2 self-end sm:h-96 md:h-[30rem]">
            <Suspense fallback={null}>
              <HeroPhotos />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="container-page flex flex-col gap-20 pt-16">
        <Suspense
          fallback={FEATURED_CATEGORY_URL_KEYS.map((key) => (
            <div key={key}>
              <div className="skeleton mb-8 h-9 w-40" />
              <ProductGridSkeleton count={PRODUCTS_PER_SECTION} />
            </div>
          ))}
        >
          <FeaturedSections />
        </Suspense>
      </div>
    </>
  );
}

async function HeroPhotos() {
  const sections = await getSections();
  return sections.slice(0, 2).map(({ category, products }) => {
    const src = mediaUrl(products[0].image?.url);
    return (
      src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={category.uid} src={src} alt="" className="product-photo min-h-0 object-contain object-bottom" />
      )
    );
  });
}

async function FeaturedSections() {
  const sections = await getSections();
  return sections.map(({ category, leaves, products }) => (
    <section key={category.uid} aria-labelledby={`section-${category.url_key}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id={`section-${category.url_key}`}
          className="text-3xl font-bold tracking-tight"
        >
          {category.name}
        </h2>
        <Link href={`/category/${category.url_key}`} className="text-link font-medium">
          Shop all<span className="sr-only"> {category.name}</span>
        </Link>
      </div>
      <ul className="mb-8 mt-4 flex flex-wrap gap-2">
        {leaves.map((c) => (
          <li key={c.uid}>
            <Link href={`/category/${c.url_key}`} className="chip">
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
      <ProductGrid products={products} />
    </section>
  ));
}
