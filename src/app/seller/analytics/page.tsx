import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function SellerAnalyticsContent() {
  const ctx = await requirePageAuth("/seller/analytics");
  const supabase = await createClient();

  const { data: seller } = await supabase
    .from("sellers")
    .select("id, display_name")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="Seller profile required"
        description="Complete KYC onboarding to unlock seller performance analytics."
      />
    );
  }

  const [
    { count: totalOrders },
    { count: activeListings },
    { data: settlements },
  ] = await Promise.all([
    supabase
      .from("shipments")
      .select("*", { count: "exact", head: true })
      .eq("seller_id", seller.id),
    supabase
      .from("listings")
      .select("*", { count: "exact", head: true })
      .eq("seller_id", seller.id)
      .eq("status", "active"),
    supabase
      .from("settlements")
      .select("gross_paise, net_payout_paise")
      .eq("seller_id", seller.id),
  ]);

  const grossSales = (settlements ?? []).reduce((s, r) => s + r.gross_paise, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Seller Performance Analytics — {seller.display_name}
      </h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">Active Listings</p>
          <p className="text-fg mt-1 text-2xl font-extrabold">
            {activeListings ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">Total Shipments</p>
          <p className="text-fg mt-1 text-2xl font-extrabold">
            {totalOrders ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">
            Settled Gross GMV
          </p>
          <p className="text-fg mt-1 font-mono text-2xl font-extrabold">
            {formatPaise(grossSales)}
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function SellerAnalyticsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerAnalyticsContent />
    </Suspense>
  );
}
