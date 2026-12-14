import { Suspense } from "react";
import { ProfileForm } from "@/features/auth/components/AccountForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function ProfileContent() {
  const ctx = await requirePageAuth("/account");
  const supabase = await createClient();

  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", ctx.userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", ctx.userId),
  ]);

  return (
    <ProfileForm
      email={ctx.email}
      profile={profile}
      roles={(roleRows ?? []).map((r) => r.role)}
    />
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <ProfileContent />
    </Suspense>
  );
}
