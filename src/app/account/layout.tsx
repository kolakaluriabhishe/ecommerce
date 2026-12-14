import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { requirePageAuth } from "@/lib/auth/guards";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const navLinks = [
  { href: "/account", label: "Profile" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/wishlists", label: "Wishlists" },
  { href: "/account/coins", label: "Coins & Plus" },
  { href: "/account/notifications", label: "Notifications" },
  { href: "/account/security", label: "Security & MFA" },
  { href: "/account/privacy", label: "Privacy & DPDP" },
  { href: "/account/support", label: "Support" },
];

async function AccountShell({ children }: { children: ReactNode }) {
  const ctx = await requirePageAuth("/account");

  return (
    <div className="bg-bg flex min-h-screen flex-col">
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <BrandMark subtitle="My Account" />
          <div className="flex items-center gap-3 text-xs">
            <span className="text-fg-muted hidden sm:inline">{ctx.email}</span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="border-border text-fg hover:bg-surface-muted min-h-9 rounded-lg border px-3 font-semibold"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <aside aria-label="Account navigation">
          <nav className="flex flex-wrap gap-1 md:flex-col">
            {navLinks.map((item) => (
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

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="bg-bg min-h-screen p-8" />}>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
