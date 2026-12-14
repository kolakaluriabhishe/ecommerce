import { Suspense } from "react";
import { AddressBook } from "@/features/auth/components/AccountForms";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function AddressesContent() {
  const ctx = await requirePageAuth("/account/addresses");
  const supabase = await createClient();

  const { data: addresses } = await supabase
    .from("addresses")
    .select("*")
    .eq("user_id", ctx.userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  return <AddressBook addresses={addresses ?? []} />;
}

export default function AccountAddressesPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AddressesContent />
    </Suspense>
  );
}
