import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function WishlistsContent() {
  const ctx = await requirePageAuth("/account/wishlists");
  const supabase = await createClient();

  const { data: lists } = await supabase
    .from("wishlists")
    .select("id, name")
    .eq("user_id", ctx.userId);

  const listIds = (lists ?? []).map((w) => w.id);
  const { data: items } = listIds.length
    ? await supabase
        .from("wishlist_items")
        .select("id, listing_id")
        .in("wishlist_id", listIds)
    : { data: [] };

  const listingIds = (items ?? []).map((i) => i.listing_id);
  const { data: listings } = listingIds.length
    ? await supabase
        .from("listings")
        .select("id, sku, price_paise")
        .in("id", listingIds)
    : { data: [] };

  if (!listings || listings.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Save products from any product page to track price drops."
        action={
          <Link
            href="/search"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
          >
            Browse Products
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Saved Wishlists</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {listings.map((l) => (
          <Card key={l.id} className="flex items-center justify-between p-4">
            <span className="text-fg font-mono text-xs font-bold">{l.sku}</span>
            <span className="text-primary font-mono text-sm font-bold">
              {formatPaise(l.price_paise)}
            </span>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function WishlistsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <WishlistsContent />
    </Suspense>
  );
}
