import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function AdminSupportContent() {
  await requireAdminPage(["super_admin", "admin_support"], "/admin/support");
  const supabase = await createClient();

  const [{ data: grievances }, { data: tickets }] = await Promise.all([
    supabase
      .from("grievances")
      .select("*")
      .order("resolution_deadline_at", { ascending: true })
      .limit(30),
    supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        Support Tickets &amp; Statutory Grievances
      </h1>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          Grievance Redressal Queue (48h Ack / 30d Resolution SLA)
        </h2>
        {!grievances || grievances.length === 0 ? (
          <p className="text-fg-muted text-xs">No open grievances.</p>
        ) : (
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
                    Deadline: {formatIstDateTime(g.resolution_deadline_at)}{" "}
                    {g.nch_reference ? `• NCH: ${g.nch_reference}` : ""}
                  </p>
                </div>
                <Badge>{g.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          Customer Support Tickets
        </h2>
        {!tickets || tickets.length === 0 ? (
          <p className="text-fg-muted text-xs">No open tickets.</p>
        ) : (
          <ul className="divide-border divide-y text-xs">
            {tickets.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <span>
                  <strong className="font-mono">{t.ticket_no}</strong> —{" "}
                  {t.subject}
                </span>
                <Badge>{t.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function AdminSupportPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminSupportContent />
    </Suspense>
  );
}
