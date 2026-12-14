import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AdvanceShipmentForm } from "@/features/orders/components/OrderClientActions";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function SellerOrdersContent() {
  const ctx = await requirePageAuth("/seller/orders");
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
        description="Complete onboarding before fulfilling orders."
        action={
          <Link
            href="/seller/onboarding"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
          >
            Start KYC
          </Link>
        }
      />
    );
  }

  const { data: shipments } = await supabase
    .from("shipments")
    .select("*")
    .eq("seller_id", seller.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (!shipments || shipments.length === 0) {
    return (
      <EmptyState
        title="No shipments yet"
        description="New customer orders for your listings will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Seller Order Fulfilment</h1>
      {shipments.map((s) => (
        <Card key={s.id} className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-fg font-mono font-bold">
                Shipment {s.id.slice(0, 8)}
              </span>
              <p className="text-fg-muted">
                Created: {formatIstDateTime(s.created_at)}{" "}
                {s.awb ? `• AWB: ${s.awb}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge>{s.status}</Badge>
              <a
                href={`/api/invoices/${s.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-semibold hover:underline"
              >
                Invoice PDF
              </a>
            </div>
          </div>
          <AdvanceShipmentForm
            shipmentId={s.id}
            orderNo={s.order_id.slice(0, 8)}
            currentStatus={s.status}
          />
        </Card>
      ))}
    </div>
  );
}

export default function SellerOrdersPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerOrdersContent />
    </Suspense>
  );
}
