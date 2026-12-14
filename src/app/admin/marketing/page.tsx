import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function AdminMarketingContent() {
  await requireAdminPage(
    ["super_admin", "admin_marketing"],
    "/admin/marketing",
  );
  const supabase = await createClient();

  const [{ data: coupons }, { data: campaigns }] = await Promise.all([
    supabase
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("ad_campaigns")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Coupons, Sales &amp; Sponsored Ads
      </h1>
      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          Active &amp; Scheduled Coupons
        </h2>
        {!coupons || coupons.length === 0 ? (
          <p className="text-fg-muted text-xs">No coupons created yet.</p>
        ) : (
          <ul className="divide-border divide-y text-xs">
            {coupons.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>
                  <strong className="text-primary font-mono">{c.code}</strong> —{" "}
                  {c.title}
                </span>
                <Badge variant={c.is_active ? "success" : "default"}>
                  {c.is_active ? "Active" : "Inactive"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">Sponsored Ad Campaigns</h2>
        {!campaigns || campaigns.length === 0 ? (
          <p className="text-fg-muted text-xs">No sponsored campaigns yet.</p>
        ) : (
          <ul className="divide-border divide-y text-xs">
            {campaigns.map((ad) => (
              <li
                key={ad.id}
                className="flex items-center justify-between py-2"
              >
                <span className="font-semibold">{ad.name}</span>
                <Badge>{ad.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function AdminMarketingPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminMarketingContent />
    </Suspense>
  );
}
