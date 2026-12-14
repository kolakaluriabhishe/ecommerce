import { Clock } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { createPublicClient } from "@/lib/supabase/public";

async function QuickContent() {
  let enabled = false;
  let stores: {
    id: string;
    name: string;
    city: string;
    pincode: string;
    eta_minutes: number;
  }[] = [];

  try {
    const supabase = createPublicClient();
    const [{ data: flag }, { data: darkStores }] = await Promise.all([
      supabase
        .from("feature_flags")
        .select("enabled")
        .eq("key", "quick_delivery")
        .maybeSingle(),
      supabase
        .from("dark_stores")
        .select("id, name, city, pincode, eta_minutes")
        .eq("is_active", true),
    ]);
    enabled = Boolean(flag?.enabled);
    stores = darkStores ?? [];
  } catch {
    enabled = false;
  }

  if (!enabled) {
    return (
      <EmptyState
        title="DesiCart Quick Delivery is coming soon"
        description="This hyperlocal 20-minute dark-store feature is gated behind the quick_delivery feature flag."
        icon={<Clock className="h-6 w-6" />}
        action={
          <Link
            href="/search"
            className="bg-primary text-primary-fg inline-flex h-10 items-center rounded-lg px-4 text-xs font-semibold"
          >
            Shop Standard Marketplace
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Badge variant="primary">20-Min Quick Delivery</Badge>
        <h1 className="text-fg text-2xl font-bold">Nearby Dark Stores</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stores.map((st) => (
          <Card key={st.id} className="space-y-2 p-5">
            <h2 className="text-fg text-base font-bold">{st.name}</h2>
            <p className="text-fg-muted text-xs">
              {st.city} — PIN {st.pincode} • ETA {st.eta_minutes} mins
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function QuickDeliveryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Suspense
        fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
      >
        <QuickContent />
      </Suspense>
    </div>
  );
}
