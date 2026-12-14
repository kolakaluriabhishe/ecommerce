import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AdvanceShipmentForm } from "@/features/orders/components/OrderClientActions";
import { requireDbRoles, requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function DeliveryContent() {
  await requirePageAuth("/delivery");
  let userId = "";
  try {
    const auth = await requireDbRoles(["delivery_partner", "super_admin"]);
    userId = auth.userId;
  } catch {
    return (
      <EmptyState
        title="Delivery Partner Access Required"
        description="Your account does not hold the delivery_partner role."
      />
    );
  }

  const supabase = await createClient();
  const { data: partner } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  const { data: assignments } = partner
    ? await supabase
        .from("delivery_assignments")
        .select("*")
        .eq("partner_id", partner.id)
        .order("created_at", { ascending: false })
        .limit(20)
    : { data: [] };

  const { data: codPending } = await supabase
    .from("cod_collections")
    .select("*")
    .eq("delivery_partner_id", userId)
    .eq("status", "collected");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-fg-muted text-xs font-semibold">Total Earnings</p>
          <p className="text-fg mt-1 font-mono text-xl font-extrabold">
            {formatPaise(partner?.earnings_paise ?? 0)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-fg-muted text-xs font-semibold">
            COD Cash Pending Deposit
          </p>
          <p className="text-warning mt-1 font-mono text-xl font-extrabold">
            {formatPaise(
              (codPending ?? []).reduce((s, c) => s + c.collected_paise, 0),
            )}
          </p>
        </Card>
      </div>

      <h1 className="text-fg text-lg font-bold">Assigned Trips</h1>
      {!assignments || assignments.length === 0 ? (
        <EmptyState
          title="No active delivery trips"
          description="Assigned forward deliveries and reverse pickups will appear here."
        />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <Card key={a.id} className="space-y-3 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold">
                  Trip {a.id.slice(0, 8)} ({a.type})
                </span>
                <Badge>{a.status}</Badge>
              </div>
              <AdvanceShipmentForm
                shipmentId={a.shipment_id}
                orderNo={a.shipment_id.slice(0, 8)}
                currentStatus="out_for_delivery"
              />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DeliveryPage() {
  return (
    <div className="bg-bg min-h-screen">
      <header className="border-border bg-surface border-b px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <BrandMark href="/delivery" subtitle="Rider PWA" />
          <Badge variant="primary">Mobile Ready</Badge>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-6">
        <Suspense
          fallback={
            <div className="bg-surface h-64 animate-pulse rounded-xl" />
          }
        >
          <DeliveryContent />
        </Suspense>
      </main>
    </div>
  );
}
