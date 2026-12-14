import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { BulkCsvForm } from "@/features/seller/components/SellerForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function BulkCsvContent() {
  const ctx = await requirePageAuth("/seller/catalog/bulk");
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
        description="Submit onboarding first to upload listings via CSV."
        action={
          <Link
            href="/seller/onboarding"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-5 text-sm font-semibold"
          >
            Go to Onboarding
          </Link>
        }
      />
    );
  }

  const { data: loc } = await supabase
    .from("pickup_locations")
    .select("id")
    .eq("seller_id", seller.id)
    .limit(1)
    .maybeSingle();

  if (!loc) {
    return (
      <EmptyState
        title="Pickup location required"
        description="Add a pickup warehouse before uploading bulk inventory."
      />
    );
  }

  return <BulkCsvForm sellerId={seller.id} locationId={loc.id} />;
}

export default function BulkCsvPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-72 animate-pulse rounded-xl" />}
    >
      <BulkCsvContent />
    </Suspense>
  );
}
