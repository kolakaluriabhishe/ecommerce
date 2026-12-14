import { Suspense } from "react";
import { PrivacyControls } from "@/features/auth/components/AccountForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function PrivacyContent() {
  const ctx = await requirePageAuth("/account/privacy");
  const supabase = await createClient();

  const [{ data: consents }, { data: requests }] = await Promise.all([
    supabase.from("consents").select("*").eq("user_id", ctx.userId),
    supabase
      .from("data_requests")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PrivacyControls consents={consents ?? []} requests={requests ?? []} />
  );
}

export default function AccountPrivacyPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <PrivacyContent />
    </Suspense>
  );
}
