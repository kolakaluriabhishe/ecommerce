import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { Badge } from "@/components/ui/badge";
import { requireAdminPage } from "@/lib/auth/guards";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const adminLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/sellers", label: "Sellers & KYC" },
  { href: "/admin/catalog", label: "Catalog & Moderation" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/finance", label: "Finance & Ledger" },
  { href: "/admin/marketing", label: "Offers & Sales" },
  { href: "/admin/cms", label: "CMS & Compliance" },
  { href: "/admin/support", label: "Support & Grievances" },
  { href: "/admin/settings", label: "Settings & Audit Logs" },
];

async function AdminShell({ children }: { children: ReactNode }) {
  const ctx = await requireAdminPage(
    [
      "super_admin",
      "admin_catalog",
      "admin_finance",
      "admin_marketing",
      "admin_support",
    ],
    "/admin",
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <BrandMark href="/admin" subtitle="Admin Console (MFA)" />
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="success">aal2 Verified</Badge>
            <span className="hidden text-fg-muted sm:inline">{ctx.email}</span>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 md:grid-cols-[230px_1fr]">
        <aside aria-label="Admin navigation">
          <nav className="flex flex-wrap gap-1 md:flex-col">
            {adminLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-semibold text-fg hover:bg-surface-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
        <main id="main-content" className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg p-8" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
