import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAdminPage } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function AdminCmsContent() {
  await requireAdminPage(["super_admin", "admin_marketing"], "/admin/cms");
  const supabase = await createClient();

  const [{ data: pages }, { data: flags }] = await Promise.all([
    supabase.from("cms_pages").select("*").order("slug"),
    supabase.from("feature_flags").select("*").order("key"),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-fg text-xl font-bold">
        CMS, Statutory Pages &amp; Feature Flags
      </h1>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          CMS &amp; Compliance Pages
        </h2>
        <ul className="divide-border divide-y text-xs">
          {(pages ?? []).map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2.5">
              <div>
                <Link
                  href={`/pages/${p.slug}`}
                  className="text-primary font-semibold hover:underline"
                >
                  {p.title}
                </Link>
                <p className="text-fg-muted font-mono">/pages/{p.slug}</p>
              </div>
              <Badge variant={p.is_published ? "success" : "default"}>
                {p.is_published ? "Published" : "Draft"}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">Feature Flags</h2>
        <ul className="divide-border divide-y text-xs">
          {(flags ?? []).map((f) => (
            <li
              key={f.key}
              className="flex items-center justify-between py-2.5"
            >
              <div>
                <span className="text-fg font-mono font-bold">{f.key}</span>
                <p className="text-fg-muted">{f.description}</p>
              </div>
              <Badge variant={f.enabled ? "success" : "default"}>
                {f.enabled ? "Enabled" : "Disabled"}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export default function AdminCmsPage() {
  return (
    <Suspense
      fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
    >
      <AdminCmsContent />
    </Suspense>
  );
}
