import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function SellerReturnsContent() {
  const ctx = await requirePageAuth("/seller/returns");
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
        description="Complete onboarding to view return requests."
      />
    );
  }

  const { data: returns } = await supabase
    .from("return_requests")
    .select("*")
    .eq("seller_id", seller.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (!returns || returns.length === 0) {
    return (
      <EmptyState
        title="No return requests"
        description="Buyer returns and replacement requests will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Returns &amp; Claims</h1>
      {returns.map((r) => (
        <Card
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
        >
          <div>
            <p className="text-fg font-bold capitalize">{r.type} Request</p>
            <p className="text-fg-muted">
              Reason: {r.reason} • {formatIstDateTime(r.created_at)}
            </p>
          </div>
          <Badge>{r.status}</Badge>
        </Card>
      ))}
    </div>
  );
}

export default function SellerReturnsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerReturnsContent />
    </Suspense>
  );
}
