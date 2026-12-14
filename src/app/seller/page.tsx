import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function SellerDashboardContent() {
  const ctx = await requirePageAuth("/seller");
  const supabase = await createClient();

  const { data: seller } = await supabase
    .from("sellers")
    .select("*")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="Start Selling on DesiCart"
        description="Complete your GSTIN, bank payout, and pickup warehouse KYC to publish products across India."
        action={
          <Link
            href="/seller/onboarding"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
          >
            Start Seller KYC Onboarding
          </Link>
        }
      />
    );
  }

  const { count: listingCount } = await supabase
    .from("listings")
    .select("*", { count: "exact", head: true })
    .eq("seller_id", seller.id);

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-fg">{seller.display_name}</h1>
          <p className="text-xs text-fg-muted">
            {seller.legal_name} • GSTIN: {seller.gstin ?? "Pending"}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant={seller.kyc_status === "verified" ? "success" : "warning"}>
            KYC: {seller.kyc_status}
          </Badge>
          <Badge variant={seller.status === "active" ? "success" : "default"}>
            Status: {seller.status}
          </Badge>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Total Listings</p>
          <p className="mt-1 text-2xl font-extrabold text-fg">
            {listingCount ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Catalogue</p>
          <Link
            href="/seller/catalog/new"
            className="mt-2 inline-flex min-h-7 items-center text-sm font-semibold text-primary hover:underline"
          >
            + Add New Listing
          </Link>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Inventory</p>
          <Link
            href="/seller/inventory"
            className="mt-2 inline-flex min-h-7 items-center text-sm font-semibold text-primary hover:underline"
          >
            Manage Stock
          </Link>
        </Card>
      </div>
    </div>
  );
}

export default function SellerDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-surface" />}>
      <SellerDashboardContent />
    </Suspense>
  );
}
