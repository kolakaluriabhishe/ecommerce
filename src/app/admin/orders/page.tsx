import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function AdminOrdersContent() {
  await requireAdminPage(
    ["super_admin", "admin_support", "admin_finance"],
    "/admin/orders",
  );
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (!orders || orders.length === 0) {
    return (
      <EmptyState
        title="No platform orders yet"
        description="Orders across all sellers appear here."
      />
    );
  }

  return (
    <Card className="space-y-4 p-6">
      <h1 className="text-fg text-xl font-bold">Platform Orders</h1>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-border text-fg-muted border-b uppercase">
            <tr>
              <th className="py-2 pr-3">Order No</th>
              <th className="py-2 pr-3">Method</th>
              <th className="py-2 pr-3">Total</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Created (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="py-2.5 pr-3 font-mono font-bold">
                  {o.order_no}
                </td>
                <td className="py-2.5 pr-3 uppercase">{o.payment_method}</td>
                <td className="py-2.5 pr-3 font-mono">
                  {formatPaise(o.grand_total_paise)}
                </td>
                <td className="py-2.5 pr-3">
                  <Badge>{o.status}</Badge>
                </td>
                <td className="text-fg-muted py-2.5">
                  {formatIstDateTime(o.created_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminOrdersContent />
    </Suspense>
  );
}
