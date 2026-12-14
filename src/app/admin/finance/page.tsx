import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AdminFinanceControls } from "@/features/admin/components/AdminFinanceControls";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function AdminFinanceContent() {
  await requireAdminPage(["super_admin", "admin_finance"], "/admin/finance");
  const supabase = await createClient();

  const [{ data: ledger }, { data: settlements }] = await Promise.all([
    supabase
      .from("ledger_entries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("settlements")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Finance, Refunds, Settlements &amp; Double-Entry Ledger
      </h1>
      <AdminFinanceControls />

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          Recent Double-Entry Ledger Entries
        </h2>
        {!ledger || ledger.length === 0 ? (
          <p className="text-fg-muted text-xs">No ledger entries posted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-border text-fg-muted border-b uppercase">
                <tr>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3">Debit</th>
                  <th className="py-2 pr-3">Credit</th>
                  <th className="py-2">Memo</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">
                      {row.account_code}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {row.debit_paise > 0 ? formatPaise(row.debit_paise) : "—"}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {row.credit_paise > 0
                        ? formatPaise(row.credit_paise)
                        : "—"}
                    </td>
                    <td className="text-fg-muted py-2">{row.memo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {settlements && settlements.length > 0 ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-fg text-base font-bold">Settlement Batches</h2>
          <ul className="divide-border divide-y text-xs">
            {settlements.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span className="font-mono">{s.id.slice(0, 8)}</span>
                <span className="font-mono font-bold">
                  Net: {formatPaise(s.net_payout_paise)} (TCS:{" "}
                  {formatPaise(s.tcs_paise)})
                </span>
                <Badge>{s.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

export default function AdminFinancePage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminFinanceContent />
    </Suspense>
  );
}
