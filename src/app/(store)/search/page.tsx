import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProductCard } from "@/components/shared/ProductCard";
import { FilterSidebar } from "@/features/catalog/components/FilterSidebar";
import {
  getCachedFilterFacets,
  searchCatalogProducts,
} from "@/features/catalog/queries";

async function SearchResults({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const getStr = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);

  const page = Math.max(1, Number(getStr("page") ?? "1") || 1);
  const sort =
    (getStr("sort") as
      | "relevance"
      | "price_asc"
      | "price_desc"
      | "rating"
      | "newest"
      | undefined) ?? "relevance";

  const [{ items, total, pageSize }, facets] = await Promise.all([
    searchCatalogProducts({
      q: getStr("q"),
      category: getStr("category"),
      brand: getStr("brand"),
      minPrice: getStr("minPrice") ? Number(getStr("minPrice")) : undefined,
      maxPrice: getStr("maxPrice") ? Number(getStr("maxPrice")) : undefined,
      rating: getStr("rating") ? Number(getStr("rating")) : undefined,
      origin: getStr("origin"),
      inStock: getStr("inStock") === "1",
      sort,
      page,
    }),
    getCachedFilterFacets(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const queryText = getStr("q");

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[260px_1fr]">
      <FilterSidebar categories={facets.categories} brands={facets.brands} />

      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-fg text-2xl font-bold">
              {queryText ? `Results for "${queryText}"` : "Browse Marketplace"}
            </h1>
            <p className="text-fg-muted text-xs">
              {total.toLocaleString("en-IN")} product(s) found •{" "}
              <Link
                href="/pages/ranking-factors"
                className="text-primary hover:underline"
              >
                How results are ranked
              </Link>
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="No matching products"
            description="Try removing a filter or searching with broader keywords."
            action={
              <Link
                href="/search"
                className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
              >
                Clear All Filters
              </Link>
            }
          />
        ) : (
          <>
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

            {totalPages > 1 ? (
              <div className="border-border flex items-center justify-between border-t pt-4 text-xs">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Link
                      href={`/search?page=${page - 1}`}
                      className="border-border hover:bg-surface-muted rounded-lg border px-3 py-1.5 font-semibold"
                    >
                      Previous
                    </Link>
                  ) : null}
                  {page < totalPages ? (
                    <Link
                      href={`/search?page=${page + 1}`}
                      className="border-border hover:bg-surface-muted rounded-lg border px-3 py-1.5 font-semibold"
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-8">Loading catalogue...</div>
      }
    >
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}
