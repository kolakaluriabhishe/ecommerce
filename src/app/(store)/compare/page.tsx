import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { getCachedProductBySlug } from "@/features/catalog/queries";
import { formatPaise } from "@/lib/money";

async function CompareContent({
  searchParams,
}: {
  searchParams: Promise<{ slugs?: string }>;
}) {
  const sp = await searchParams;
  const slugs = (sp.slugs ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  if (slugs.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <EmptyState
          title="No products selected to compare"
          description="Pass ?slugs=product-a,product-b from the catalogue to compare prices, origins, and ratings side by side."
          action={
            <Link
              href="/search"
              className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg"
            >
              Browse Products
            </Link>
          }
        />
      </div>
    );
  }

  const items = (await Promise.all(slugs.map((s) => getCachedProductBySlug(s)))).filter(
    (x): x is NonNullable<typeof x> => x !== null,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold text-fg">Compare Products</h1>
      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="py-3 pr-4 font-bold text-fg-muted">Attribute</th>
              {items.map((it) => (
                <th key={it.product.id} className="py-3 pr-4 font-bold text-fg">
                  <Link href={`/p/${it.product.slug}`} className="hover:text-primary">
                    {it.product.title}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="py-2.5 pr-4 font-semibold text-fg-muted">Brand</td>
              {items.map((it) => (
                <td key={it.product.id} className="py-2.5 pr-4">
                  {it.brand?.name ?? "—"}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-semibold text-fg-muted">Price</td>
              {items.map((it) => (
                <td key={it.product.id} className="py-2.5 pr-4 font-mono font-bold">
                  {it.listings[0] ? formatPaise(it.listings[0].price_paise) : "—"}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-semibold text-fg-muted">Origin</td>
              {items.map((it) => (
                <td key={it.product.id} className="py-2.5 pr-4">
                  {it.product.country_of_origin}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pr-4 font-semibold text-fg-muted">Warranty</td>
              {items.map((it) => (
                <td key={it.product.id} className="py-2.5 pr-4">
                  {it.product.warranty ?? "—"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export default function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ slugs?: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl p-8">Loading comparison...</div>}>
      <CompareContent searchParams={searchParams} />
    </Suspense>
  );
}
