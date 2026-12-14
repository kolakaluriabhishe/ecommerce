import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function SellerCatalogContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const ctx = await requirePageAuth("/seller/catalog");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const pageSize = 20;
  const from = (page - 1) * pageSize;

  const supabase = await createClient();
  const { data: seller } = await supabase
    .from("sellers")
    .select("id")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="Seller profile required"
        description="Submit your KYC onboarding before managing product listings."
        action={
          <Link
            href="/seller/onboarding"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-5 text-sm font-semibold"
          >
            Complete KYC
          </Link>
        }
      />
    );
  }

  const { data: listings, count } = await supabase
    .from("listings")
    .select("*", { count: "exact" })
    .eq("seller_id", seller.id)
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (!listings || listings.length === 0) {
    return (
      <EmptyState
        title="No listings yet"
        description="Create your first listing or bulk upload via CSV."
        action={
          <Link
            href="/seller/catalog/new"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-5 text-sm font-semibold"
          >
            Create Listing
          </Link>
        }
      />
    );
  }

  return (
    <Card className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-fg text-xl font-bold">
          Seller Listings ({count ?? listings.length})
        </h1>
        <Link
          href="/seller/catalog/new"
          className="bg-primary text-primary-fg inline-flex h-9 items-center rounded-lg px-4 text-xs font-semibold"
        >
          + Add Listing
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-border text-fg-muted border-b text-xs uppercase">
            <tr>
              <th className="py-2 pr-4">SKU</th>
              <th className="py-2 pr-4">Price</th>
              <th className="py-2 pr-4">MRP</th>
              <th className="py-2 pr-4">HSN / GST</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {listings.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-4 font-mono text-xs font-bold">
                  {item.sku}
                </td>
                <td className="py-2.5 pr-4 font-mono">
                  {formatPaise(item.price_paise)}
                </td>
                <td className="text-fg-muted py-2.5 pr-4 font-mono">
                  {formatPaise(item.mrp_paise)}
                </td>
                <td className="py-2.5 pr-4 text-xs">
                  {item.hsn} ({item.gst_rate_bps / 100}%)
                </td>
                <td className="py-2.5">
                  <Badge
                    variant={item.status === "active" ? "success" : "warning"}
                  >
                    {item.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function SellerCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerCatalogContent searchParams={searchParams} />
    </Suspense>
  );
}
