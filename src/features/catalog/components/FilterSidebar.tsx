"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function FilterSidebar({
  categories,
  brands,
  hideCategorySelect = false,
}: {
  categories: { id: string; name: string; slug: string }[];
  brands: { id: string; name: string; slug: string }[];
  hideCategorySelect?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`);
  }

  function clearFilters() {
    const q = searchParams.get("q");
    router.push(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname);
  }

  return (
    <aside
      aria-label="Product filters"
      className="border-border bg-surface space-y-5 rounded-xl border p-4 text-xs"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-fg text-sm font-bold">Filters</h2>
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          Reset
        </Button>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="f-sort" className="text-fg font-semibold">
          Sort By
        </label>
        <select
          id="f-sort"
          value={searchParams.get("sort") ?? "relevance"}
          onChange={(e) => updateParam("sort", e.target.value)}
          className="border-border bg-surface text-fg flex h-9 w-full rounded-lg border px-2.5 text-xs"
        >
          <option value="relevance">Relevance</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating">Customer Rating</option>
          <option value="newest">Newest Arrivals</option>
        </select>
      </div>

      {!hideCategorySelect ? (
        <div className="space-y-1.5">
          <label htmlFor="f-cat" className="text-fg font-semibold">
            Category
          </label>
          <select
            id="f-cat"
            value={searchParams.get("category") ?? ""}
            onChange={(e) => updateParam("category", e.target.value)}
            className="border-border bg-surface text-fg flex h-9 w-full rounded-lg border px-2.5 text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="f-brand" className="text-fg font-semibold">
          Brand
        </label>
        <select
          id="f-brand"
          value={searchParams.get("brand") ?? ""}
          onChange={(e) => updateParam("brand", e.target.value)}
          className="border-border bg-surface text-fg flex h-9 w-full rounded-lg border px-2.5 text-xs"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="f-origin" className="text-fg font-semibold">
          Country of Origin
        </label>
        <select
          id="f-origin"
          value={searchParams.get("origin") ?? ""}
          onChange={(e) => updateParam("origin", e.target.value)}
          className="border-border bg-surface text-fg flex h-9 w-full rounded-lg border px-2.5 text-xs"
        >
          <option value="">Any Country</option>
          <option value="IN">India (IN)</option>
          <option value="JP">Japan (JP)</option>
          <option value="DE">Germany (DE)</option>
          <option value="US">United States (US)</option>
          <option value="CN">China (CN)</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="f-rating" className="text-fg font-semibold">
          Minimum Rating
        </label>
        <select
          id="f-rating"
          value={searchParams.get("rating") ?? ""}
          onChange={(e) => updateParam("rating", e.target.value)}
          className="border-border bg-surface text-fg flex h-9 w-full rounded-lg border px-2.5 text-xs"
        >
          <option value="">Any Rating</option>
          <option value="4">4★ &amp; above</option>
          <option value="3">3★ &amp; above</option>
        </select>
      </div>

      <label className="text-fg flex min-h-7 cursor-pointer items-center gap-2 font-semibold">
        <input
          type="checkbox"
          checked={searchParams.get("inStock") === "1"}
          onChange={(e) => updateParam("inStock", e.target.checked ? "1" : "")}
          className="accent-primary h-4 w-4"
        />
        In Stock Only
      </label>
    </aside>
  );
}
