import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireDbRoles, requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function HubContent() {
  await requirePageAuth("/hub");
  try {
    await requireDbRoles(["hub_staff", "super_admin"]);
  } catch {
    return (
      <EmptyState
        title="Hub Staff Access Required"
        description="Your account does not hold the hub_staff role."
      />
    );
  }

  const supabase = await createClient();
  const [{ data: hubs }, { data: scans }] = await Promise.all([
    supabase.from("hubs").select("*").eq("is_active", true),
    supabase
      .from("hub_scans")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Sortation Hub Console ({hubs?.length ?? 0} Active Hubs)
      </h1>
      {!scans || scans.length === 0 ? (
        <EmptyState
          title="No hub barcode scans yet"
          description="Inward, sortation, dispatch, and reverse QC scans appear here."
        />
      ) : (
        <Card className="p-4">
          <ul className="divide-border divide-y text-xs">
            {scans.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>
                  <strong className="font-mono">
                    {s.shipment_id.slice(0, 8)}
                  </strong>{" "}
                  — {s.scan_type} {s.bag_code ? `(${s.bag_code})` : ""}
                </span>
                <span className="text-fg-muted">
                  {formatIstDateTime(s.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function HubPage() {
  return (
    <div className="bg-bg min-h-screen">
      <header className="border-border bg-surface border-b px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BrandMark href="/hub" subtitle="Sortation Hub" />
          <Badge>Operations</Badge>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-4 py-6">
        <Suspense
          fallback={
            <div className="bg-surface h-64 animate-pulse rounded-xl" />
          }
        >
          <HubContent />
        </Suspense>
      </main>
    </div>
  );
}
