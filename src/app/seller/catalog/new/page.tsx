import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { NewListingForm } from "@/features/seller/components/SellerForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function NewListingContent() {
  const ctx = await requirePageAuth("/seller/catalog/new");
  const supabase = await createClient();

  const { data: seller } = await supabase
    .from("sellers")
    .select("id")
    .eq("owner_id", ctx.userId)
    .maybeSingle();

  if (!seller) {
    return (
      <EmptyState
        title="Complete KYC first"
        description="Register as a seller before publishing listings."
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

  const [{ data: categories }, { data: brands }, { data: locations }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort"),
      supabase.from("brands").select("*").eq("is_active", true).order("name"),
      supabase
        .from("pickup_locations")
        .select("*")
        .eq("seller_id", seller.id)
        .eq("is_active", true),
    ]);

  return (
    <NewListingForm
      sellerId={seller.id}
      categories={categories ?? []}
      brands={brands ?? []}
      locations={locations ?? []}
    />
  );
}

export default function NewListingPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-96 animate-pulse rounded-xl" />}
    >
      <NewListingContent />
    </Suspense>
  );
}
