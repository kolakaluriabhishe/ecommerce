import { CheckCircle2, FileText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function CheckoutSuccessContent({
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

  const { data: shipments } = await supabase
    .from("shipments")
    .select("id, seller_id, status")
    .eq("order_id", order.id);

  return (
    <Card className="mx-auto max-w-2xl space-y-5 p-6">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="text-success h-8 w-8" aria-hidden="true" />
        <div>
          <h1 className="text-fg text-2xl font-bold">
            Order Confirmed — {order.order_no}
          </h1>
          <p className="text-fg-muted text-xs">
            Method: {order.payment_method.toUpperCase()} • Total:{" "}
            <span className="font-mono font-bold">
              {formatPaise(order.grand_total_paise)}
            </span>
          </p>
        </div>
      </div>

      <div className="border-border space-y-2 border-t pt-4">
        <h2 className="text-fg text-sm font-bold">
          Shipments &amp; GST Invoices ({shipments?.length ?? 0})
        </h2>
        {(shipments ?? []).map((s, idx) => (
          <div
            key={s.id}
            className="border-border flex items-center justify-between rounded-lg border p-3 text-xs"
          >
            <div>
              <span className="font-semibold">Shipment #{idx + 1}</span>{" "}
              <Badge>{s.status}</Badge>
            </div>
            <a
              href={`/api/invoices/${s.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Download GST Invoice
            </a>
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <Link
          href={`/account/orders/${order.id}`}
          className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
        >
          Track Order
        </Link>
        <Link
          href="/"
          className="border-border text-fg inline-flex h-10 items-center rounded-lg border px-4 text-xs font-semibold"
        >
          Continue Shopping
        </Link>
      </div>
    </Card>
  );
}

export default function CheckoutSuccessPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  return (
    <div className="px-4 py-10">
      <Suspense
        fallback={
          <div className="bg-surface mx-auto h-64 max-w-2xl animate-pulse rounded-xl" />
        }
      >
        <CheckoutSuccessContent params={params} />
      </Suspense>
    </div>
  );
}
