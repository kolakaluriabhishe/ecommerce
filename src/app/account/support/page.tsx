import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SupportAndGrievanceForms } from "@/features/orders/components/OrderClientActions";
import { requirePageAuth } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function SupportContent() {
  const ctx = await requirePageAuth("/account/support");
  const supabase = await createClient();

  const [{ data: tickets }, { data: grievances }] = await Promise.all([
    supabase
      .from("tickets")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("grievances")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Customer Care &amp; Grievance Redressal
      </h1>
      <SupportAndGrievanceForms />

      {grievances && grievances.length > 0 ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-fg text-base font-bold">Registered Grievances</h2>
          <ul className="divide-border divide-y text-xs">
            {grievances.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <span className="text-primary font-mono font-bold">
                    {g.complaint_no}
                  </span>{" "}
                  — {g.subject}
                  <p className="text-fg-muted">
                    Resolution SLA:{" "}
                    {formatIstDateTime(g.resolution_deadline_at)}
                  </p>
                </div>
                <Badge>{g.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {tickets && tickets.length > 0 ? (
        <Card className="space-y-3 p-5">
          <h2 className="text-fg text-base font-bold">Support Tickets</h2>
          <ul className="divide-border divide-y text-xs">
            {tickets.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between py-2.5"
              >
                <span>
                  <strong className="font-mono">{t.ticket_no}</strong> —{" "}
                  {t.subject}
                </span>
                <Badge>{t.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

export default function AccountSupportPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <SupportContent />
    </Suspense>
  );
}
