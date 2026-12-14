import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProductCard } from "@/components/shared/ProductCard";
import { FilterSidebar } from "@/features/catalog/components/FilterSidebar";
import {
  getCachedFilterFacets,
  searchCatalogProducts,
} from "@/features/catalog/queries";

async function CategoryContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp, facets] = await Promise.all([
    params,
    searchParams,
    getCachedFilterFacets(),
  ]);

  const category = facets.categories.find((c) => c.slug === slug);
  const getStr = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);

  const { items, total } = await searchCatalogProducts({
    category: slug,
    brand: getStr("brand"),
    origin: getStr("origin"),
    rating: getStr("rating") ? Number(getStr("rating")) : undefined,
    inStock: getStr("inStock") === "1",
    sort:
      (getStr("sort") as
        | "relevance"
        | "price_asc"
        | "price_desc"
        | "rating"
        | "newest"
        | undefined) ?? "relevance",
    page: Math.max(1, Number(getStr("page") ?? "1") || 1),
  });

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[260px_1fr]">
      <FilterSidebar
        categories={facets.categories}
        brands={facets.brands}
        hideCategorySelect
      />
      <div className="space-y-4">
        <nav aria-label="Breadcrumb" className="text-fg-muted text-xs">
          <Link href="/" className="hover:text-primary">
            Home
          </Link>{" "}
          /{" "}
          <span className="text-fg font-semibold">
            {category?.name ?? slug}
          </span>
        </nav>
        <h1 className="text-fg text-2xl font-bold">
          {category?.name ?? slug} ({total})
        </h1>
        {items.length === 0 ? (
          <EmptyState
            title="No products in this category yet"
            description="Check back soon or explore other categories."
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {items.map((item) => (
              <ProductCard
                key={item.product_id}
                product={{
                  id: item.product_id,
                  slug: item.slug,
                  title: item.title,
                  brandName: item.brand_name,
                  imageUrl: item.image_path,
                  pricePaise: item.price_paise,
                  mrpPaise: item.mrp_paise,
                  lowest30DayPaise: item.lowest_30d_paise,
                  ratingAvg: Number(item.rating_avg),
                  ratingCount: item.rating_count,
                  countryOfOrigin: item.country_of_origin,
                  inStock: item.available_stock > 0,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-8">Loading category...</div>
      }
    >
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
