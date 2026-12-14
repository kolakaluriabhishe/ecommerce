import { Suspense } from "react";
import { SecurityControls } from "@/features/auth/components/AccountForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function SecurityContent() {
  const ctx = await requirePageAuth("/account/security");
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verifiedTotpCount =
    factors?.totp.filter((f) => f.status === "verified").length ?? 0;

  return (
    <SecurityControls aal={ctx.aal} verifiedTotpCount={verifiedTotpCount} />
  );
}

export default function AccountSecurityPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SecurityContent />
    </Suspense>
  );
}
