import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function AdminOverviewContent() {
  await requireAdminPage(
    [
      "super_admin",
      "admin_catalog",
      "admin_finance",
      "admin_marketing",
      "admin_support",
    ],
    "/admin",
  );
  const supabase = await createClient();

  const [
    { count: pendingSellers },
    { count: pendingListings },
    { count: totalUsers },
  ] = await Promise.all([
    supabase
      .from("sellers")
      .select("*", { count: "exact", head: true })
      .neq("kyc_status", "verified"),
    supabase
      .from("listings")
      .select("*", { count: "exact", head: true })
      .in("status", ["draft", "pending_review"]),
    supabase.from("profiles").select("*", { count: "exact", head: true }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-2xl font-bold">Admin Operations Overview</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">
            Pending Seller KYC
          </p>
          <p className="text-fg mt-1 text-2xl font-extrabold">
            {pendingSellers ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">
            Listings Awaiting Review
          </p>
          <p className="text-fg mt-1 text-2xl font-extrabold">
            {pendingListings ?? 0}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-fg-muted text-xs font-semibold">
            Registered Profiles
          </p>
          <p className="text-fg mt-1 text-2xl font-extrabold">
            {totalUsers ?? 0}
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminOverviewContent />
    </Suspense>
  );
}
