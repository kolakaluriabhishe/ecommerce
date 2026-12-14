import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function OrdersListContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const ctx = await requirePageAuth("/account/orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const pageSize = 15;
  const from = (page - 1) * pageSize;

  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (!orders || orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        description="Once you place an order on DesiCart, track shipments and download GST invoices here."
        action={
          <Link
            href="/search"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
          >
            Browse Products
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">My Orders</h1>
      <div className="space-y-3">
        {orders.map((order) => (
          <Card
            key={order.id}
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="space-y-1 text-xs">
              <Link
                href={`/account/orders/${order.id}`}
                className="text-primary font-mono text-sm font-bold hover:underline"
              >
                {order.order_no}
              </Link>
              <p className="text-fg-muted">
                Placed: {formatIstDateTime(order.created_at)} •{" "}
                {order.payment_method.toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge>{order.status}</Badge>
              <span className="text-fg font-mono text-sm font-bold">
                {formatPaise(order.grand_total_paise)}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <OrdersListContent searchParams={searchParams} />
    </Suspense>
  );
}
