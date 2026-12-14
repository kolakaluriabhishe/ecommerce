import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatIstDateTime } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

async function AdminSettingsContent() {
  await requireAdminPage(["super_admin"], "/admin/settings");
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-fg">
        Immutable Audit Log Viewer
      </h1>
      {!logs || logs.length === 0 ? (
        <EmptyState
          title="No audit events yet"
          description="Admin approvals, overrides, and role grants appear here."
        />
      ) : (
        <Card className="overflow-x-auto p-4">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border uppercase text-fg-muted">
              <tr>
                <th className="py-2 pr-3">Time (IST)</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-3 whitespace-nowrap text-fg-muted">
                    {formatIstDateTime(log.created_at)}
                  </td>
                  <td className="py-2 pr-3">
                    <Badge>{log.action}</Badge>
                  </td>
                  <td className="py-2 pr-3 font-mono">
                    {log.entity_type}:{log.entity_id ?? "—"}
                  </td>
                  <td className="py-2 text-fg-muted">{log.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-surface" />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
