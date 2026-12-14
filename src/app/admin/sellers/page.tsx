import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SellerReviewControls } from "@/features/admin/components/AdminActions";
import { requireAdminPage } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function AdminSellersContent() {
  await requireAdminPage(["super_admin", "admin_finance"], "/admin/sellers");
  const supabase = await createClient();

  const { data: sellers } = await supabase
    .from("sellers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (!sellers || sellers.length === 0) {
    return (
      <EmptyState
        title="No seller applications"
        description="Seller KYC submissions will appear here for finance review."
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Seller KYC &amp; Approvals</h1>
      {sellers.map((s) => (
        <Card key={s.id} className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-fg text-base font-bold">{s.display_name}</h2>
              <p className="text-fg-muted text-xs">
                {s.legal_name} • GSTIN: {s.gstin ?? "—"} • PAN:{" "}
                {s.pan_masked ?? "—"}
              </p>
            </div>
            <div className="flex gap-2">
              <Badge
                variant={s.kyc_status === "verified" ? "success" : "warning"}
              >
                KYC: {s.kyc_status}
              </Badge>
              <Badge>{s.status}</Badge>
            </div>
          </div>
          <SellerReviewControls sellerId={s.id} />
        </Card>
      ))}
    </div>
  );
}

export default function AdminSellersPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminSellersContent />
    </Suspense>
  );
}
