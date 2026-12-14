import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDate } from "@/lib/date";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function SellerSettlementsContent() {
  const ctx = await requirePageAuth("/seller/settlements");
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
        description="Complete onboarding to view settlements."
      />
    );
  }

  const { data: settlements } = await supabase
    .from("settlements")
    .select("*")
    .eq("seller_id", seller.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (!settlements || settlements.length === 0) {
    return (
      <EmptyState
        title="No settlements generated yet"
        description="Payouts are generated after order delivery plus the return window."
      />
    );
  }

  return (
    <Card className="space-y-4 p-6">
      <h1 className="text-fg text-xl font-bold">
        Settlement Statements (GST &amp; TCS Breakup)
      </h1>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-border text-fg-muted border-b uppercase">
            <tr>
              <th className="py-2 pr-3">Period End</th>
              <th className="py-2 pr-3">Gross</th>
              <th className="py-2 pr-3">Comm + Fees</th>
              <th className="py-2 pr-3">GST on Fees</th>
              <th className="py-2 pr-3">TCS</th>
              <th className="py-2 pr-3">Net Payout</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {settlements.map((st) => (
              <tr key={st.id}>
                <td className="py-2.5 pr-3">{formatIstDate(st.period_end)}</td>
                <td className="py-2.5 pr-3 font-mono">
                  {formatPaise(st.gross_paise)}
                </td>
                <td className="text-danger py-2.5 pr-3 font-mono">
                  −{formatPaise(st.commission_paise + st.fees_paise)}
                </td>
                <td className="text-danger py-2.5 pr-3 font-mono">
                  −{formatPaise(st.fee_gst_paise)}
                </td>
                <td className="text-danger py-2.5 pr-3 font-mono">
                  −{formatPaise(st.tcs_paise)}
                </td>
                <td className="text-success py-2.5 pr-3 font-mono font-bold">
                  {formatPaise(st.net_payout_paise)}
                </td>
                <td className="py-2.5">
                  <Badge>{st.status}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function SellerSettlementsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SellerSettlementsContent />
    </Suspense>
  );
}
