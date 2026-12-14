import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function SellerAdsContent() {
  const ctx = await requirePageAuth("/seller/ads");
  const supabase = await createClient();

  const { data: seller } = await supabase
    .from("sellers")
    .select("id")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="Seller KYC required"
        description="Complete onboarding before running sponsored product ads."
      />
    );
  }

  const { data: campaigns } = await supabase
    .from("ad_campaigns")
    .select("*")
    .eq("seller_id", seller.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Sponsored Product Campaigns</h1>
      <p className="text-fg-muted text-xs">
        All sponsored placements are clearly labelled &ldquo;Sponsored&rdquo;
        and tracked separately from organic ranking.
      </p>
      {!campaigns || campaigns.length === 0 ? (
        <EmptyState
          title="No active ad campaigns"
          description="Create a CPC campaign once your listings are approved."
        />
      ) : (
        <div className="grid gap-3">
          {campaigns.map((c) => (
            <Card
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
            >
              <div>
                <p className="text-fg text-sm font-bold">{c.name}</p>
                <p className="text-fg-muted">
                  Daily Budget: {formatPaise(c.daily_budget_paise)} • CPC:{" "}
                  {formatPaise(c.cpc_bid_paise)} • Spent:{" "}
                  {formatPaise(c.spent_paise)}
                </p>
              </div>
              <Badge>{c.status}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SellerAdsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerAdsContent />
    </Suspense>
  );
}
