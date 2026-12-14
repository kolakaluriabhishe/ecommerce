import { Bell } from "lucide-react";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function NotificationsContent() {
  const ctx = await requirePageAuth("/account/notifications");
  const supabase = await createClient();

  const { data: items } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (!items || items.length === 0) {
    return (
      <EmptyState
        title="No notifications yet"
        description="Order status updates, refund confirmations, and security alerts appear here."
        icon={<Bell className="h-6 w-6" />}
      />
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-fg text-xl font-bold">Notifications</h1>
      <div className="space-y-2">
        {items.map((n) => (
          <Card
            key={n.id}
            className="flex items-start justify-between gap-3 p-4 text-xs"
          >
            <div className="space-y-1">
              <p className="text-fg text-sm font-bold">{n.title}</p>
              <p className="text-fg-muted">{n.body}</p>
              <p className="text-fg-muted text-[11px]">
                {formatIstDateTime(n.created_at)}
              </p>
            </div>
            <Badge>{n.status}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function AccountNotificationsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <NotificationsContent />
    </Suspense>
  );
}
