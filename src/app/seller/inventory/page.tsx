import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { InventoryAdjustRow } from "@/features/seller/components/SellerForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function SellerInventoryContent() {
  const ctx = await requirePageAuth("/seller/inventory");
  const supabase = await createClient();

  const { data: seller } = await supabase
    .from("sellers")
    .select("id")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="No seller account"
        description="Complete onboarding to manage warehouse stock."
      />
    );
  }

  const { data: listings } = await supabase
    .from("listings")
    .select("id, sku")
    .eq("seller_id", seller.id);

  const listingIds = (listings ?? []).map((l) => l.id);
  const skuMap = new Map((listings ?? []).map((l) => [l.id, l.sku]));

  const { data: invRows } = listingIds.length
    ? await supabase
        .from("inventory")
        .select("*")
        .in("listing_id", listingIds)
    : { data: [] };

  if (!invRows || invRows.length === 0) {
    return (
      <EmptyState
        title="No inventory records"
        description="Create a listing to allocate stock at your pickup warehouse."
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-fg">Warehouse Inventory</h1>
      {invRows.map((row) => (
        <InventoryAdjustRow
          key={row.id}
          inventoryId={row.id}
          sku={skuMap.get(row.listing_id) ?? row.listing_id}
          onHand={row.on_hand}
          reserved={row.reserved}
          lowStockAt={row.low_stock_at}
        />
      ))}
    </div>
  );
}

export default function SellerInventoryPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-surface" />}>
      <SellerInventoryContent />
    </Suspense>
  );
}
