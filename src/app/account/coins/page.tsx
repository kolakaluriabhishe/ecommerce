import { Coins, Crown } from "lucide-react";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDate } from "@/lib/date";
import { formatPaise } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

async function CoinsContent() {
  const ctx = await requirePageAuth("/account/coins");
  const supabase = await createClient();

  const [{ data: coinRows }, { data: membership }, { data: plans }] =
    await Promise.all([
      supabase
        .from("coin_ledger")
        .select("*")
        .eq("user_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("memberships")
        .select("*")
        .eq("user_id", ctx.userId)
        .eq("status", "active")
        .maybeSingle(),
      supabase.from("membership_plans").select("*").eq("is_active", true),
    ]);

  const balance = (coinRows ?? []).reduce((s, r) => s + r.delta_coins, 0);

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3">
          <div className="bg-primary/12 text-primary flex h-11 w-11 items-center justify-center rounded-full">
            <Coins className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-fg text-xl font-bold">DesiCart Coins</h1>
            <p className="text-fg-muted text-xs">
              1 Coin = ₹1.00 discount on eligible orders
            </p>
          </div>
        </div>
        <span className="text-primary font-mono text-2xl font-extrabold">
          {balance.toLocaleString("en-IN")} Coins
        </span>
      </Card>

      <Card className="space-y-3 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown className="text-primary h-5 w-5" aria-hidden="true" />
            <h2 className="text-fg text-lg font-bold">DesiCart Plus</h2>
          </div>
          <Badge variant={membership ? "success" : "default"}>
            {membership ? "Active Membership" : "Not Enrolled"}
          </Badge>
        </div>
        {plans?.map((plan) => (
          <div
            key={plan.id}
            className="border-border flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-xs"
          >
            <div>
              <p className="text-fg text-sm font-bold">{plan.name}</p>
              <p className="text-fg-muted">
                {plan.duration_days} days • Transparent cancel anytime
              </p>
            </div>
            <span className="text-fg font-mono text-base font-bold">
              {formatPaise(plan.price_paise)}
            </span>
          </div>
        ))}
      </Card>

      <Card className="space-y-3 p-6">
        <h2 className="text-fg text-base font-bold">Coin Ledger</h2>
        {!coinRows || coinRows.length === 0 ? (
          <p className="text-fg-muted text-xs">
            Earn DesiCart Coins on completed deliveries and referrals.
          </p>
        ) : (
          <ul className="divide-border divide-y text-xs">
            {coinRows.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>
                  {c.reason} ({formatIstDate(c.created_at)})
                </span>
                <span
                  className={`font-mono font-bold ${
                    c.delta_coins > 0 ? "text-success" : "text-danger"
                  }`}
                >
                  {c.delta_coins > 0 ? `+${c.delta_coins}` : c.delta_coins}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function AccountCoinsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <CoinsContent />
    </Suspense>
  );
}
