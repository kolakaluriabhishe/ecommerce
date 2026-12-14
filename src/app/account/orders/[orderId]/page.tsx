import { FileText } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CancelItemForm,
  RequestReturnForm,
} from "@/features/orders/components/OrderClientActions";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function OrderDetailContent({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const ctx = await requirePageAuth("/account/orders");
  const { orderId } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!order) notFound();

  const [{ data: shipments }, { data: items }, { data: events }] =
    await Promise.all([
      supabase.from("shipments").select("*").eq("order_id", order.id),
      supabase.from("order_items").select("*").eq("order_id", order.id),
      supabase
        .from("order_events")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at", { ascending: true }),
    ]);

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h1 className="text-fg text-xl font-bold">Order {order.order_no}</h1>
          <p className="text-fg-muted text-xs">
            Method: {order.payment_method.toUpperCase()} • Total:{" "}
            <span className="text-fg font-mono font-bold">
              {formatPaise(order.grand_total_paise)}
            </span>
          </p>
        </div>
        <Badge variant="primary">{order.status}</Badge>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-fg text-base font-bold">Tracking Timeline</h2>
        <StatusTimeline
          steps={(events ?? []).map((ev, idx, arr) => ({
            id: ev.id,
            label: ev.to_status.replaceAll("_", " ").toUpperCase(),
            description: ev.reason,
            timestamp: ev.created_at,
            state:
              ev.to_status.includes("failed") || ev.to_status === "cancelled"
                ? "failed"
                : idx === arr.length - 1
                  ? "current"
                  : "completed",
          }))}
        />
      </Card>

      <div className="space-y-3">
        <h2 className="text-fg text-base font-bold">Shipments &amp; Items</h2>
        {(shipments ?? []).map((ship) => {
          const shipItems = (items ?? []).filter(
            (i) => i.shipment_id === ship.id,
          );
          return (
            <Card key={ship.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-fg font-bold">
                    Courier: {ship.courier ?? "Pending dispatch"}
                  </span>{" "}
                  {ship.awb ? (
                    <span className="text-fg-muted font-mono">
                      (AWB: {ship.awb})
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <Badge>{ship.status}</Badge>
                  <a
                    href={`/api/invoices/${ship.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary inline-flex items-center gap-1 font-semibold hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    GST Invoice
                  </a>
                </div>
              </div>

              <div className="divide-border divide-y">
                {shipItems.map((item) => {
                  const snap = (item.snapshot ?? {}) as { title?: string };
                  return (
                    <div key={item.id} className="space-y-2 py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-fg text-sm font-semibold">
                          {snap.title ?? "Item"} × {item.qty}
                        </span>
                        <span className="font-mono font-bold">
                          {formatPaise(item.total_paise)}
                        </span>
                      </div>
                      {["pending_payment", "placed", "confirmed"].includes(
                        item.status,
                      ) ? (
                        <CancelItemForm orderItemId={item.id} />
                      ) : null}
                      {item.status === "delivered" ? (
                        <RequestReturnForm orderItemId={item.id} />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-72 animate-pulse rounded-xl" />}
    >
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
