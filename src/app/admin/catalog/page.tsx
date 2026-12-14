import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CreateCategoryBrandForms,
  ListingModerateControls,
} from "@/features/admin/components/AdminActions";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function AdminCatalogContent() {
  await requireAdminPage(["super_admin", "admin_catalog"], "/admin/catalog");
  const supabase = await createClient();

  const { data: listings } = await supabase
    .from("listings")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Catalog &amp; Listing Moderation
      </h1>
      <CreateCategoryBrandForms />

      {!listings || listings.length === 0 ? (
        <EmptyState
          title="No listings to moderate"
          description="Submitted seller listings will appear here."
        />
      ) : (
        <div className="space-y-3">
          {listings.map((l) => (
            <Card key={l.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 text-xs">
                  <p className="text-fg font-mono text-sm font-bold">{l.sku}</p>
                  <p className="text-fg-muted">
                    Price: {formatPaise(l.price_paise)} / MRP:{" "}
                    {formatPaise(l.mrp_paise)} • HSN: {l.hsn}
                  </p>
                </div>
                <Badge variant={l.status === "active" ? "success" : "warning"}>
                  {l.status}
                </Badge>
              </div>
              <ListingModerateControls listingId={l.id} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminCatalogPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminCatalogContent />
    </Suspense>
  );
}
