import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { getClaimsContext } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const sellerLinks = [
  { href: "/seller", label: "Dashboard" },
  { href: "/seller/onboarding", label: "KYC & Profile" },
  { href: "/seller/catalog", label: "Listings" },
  { href: "/seller/catalog/new", label: "New Listing" },
  { href: "/seller/catalog/bulk", label: "Bulk CSV" },
  { href: "/seller/inventory", label: "Inventory" },
  { href: "/seller/orders", label: "Orders" },
  { href: "/seller/returns", label: "Returns" },
  { href: "/seller/settlements", label: "Settlements" },
  { href: "/seller/ads", label: "Sponsored Ads" },
  { href: "/seller/analytics", label: "Analytics" },
];

async function SellerHeaderEmail() {
  const ctx = await getClaimsContext();
  if (!ctx?.email) return null;
  return <span className="text-fg-muted hidden sm:inline">{ctx.email}</span>;
}

export default function SellerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-bg flex min-h-screen flex-col">
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <BrandMark href="/seller" subtitle="Seller Central" />
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/"
              className="text-primary inline-flex min-h-8 items-center font-semibold hover:underline"
            >
              Storefront
            </Link>
            <Suspense fallback={null}>
              <SellerHeaderEmail />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <aside aria-label="Seller navigation">
          <nav className="flex flex-wrap gap-1 md:flex-col">
            {sellerLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-fg hover:bg-surface-muted inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-semibold"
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
