import { Search, ShoppingCart, Store, User } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/shared/BrandMark";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Input } from "@/components/ui/input";

export function StoreHeader({ userEmail }: { userEmail?: string | null }) {
  return (
    <header className="border-border bg-surface/95 sticky top-0 z-40 border-b backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        <BrandMark subtitle="Swadeshi Marketplace" />

        <form
          action="/search"
          method="get"
          role="search"
          className="hidden max-w-xl flex-1 items-center md:flex"
        >
          <div className="relative w-full">
            <Search
              className="text-fg-muted pointer-events-none absolute top-2.5 left-3 h-4 w-4"
              aria-hidden="true"
            />
            <Input
              type="search"
              name="q"
              placeholder="Search electronics, ethnic wear, home essentials..."
              aria-label="Search products on DesiCart"
              className="pr-20 pl-9"
            />
            <button
              type="submit"
              className="bg-primary text-primary-fg hover:bg-primary-hover absolute top-1.5 right-1.5 rounded-md px-3 py-1 text-xs font-semibold"
            >
              Search
            </button>
          </div>
        </form>

        <nav
          aria-label="Primary utility navigation"
          className="flex items-center gap-1.5 sm:gap-2"
        >
          <ThemeToggle />
          <Link
            href="/seller"
            className="text-fg hover:bg-surface-muted hidden items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold lg:inline-flex"
          >
            <Store className="text-primary h-4 w-4" aria-hidden="true" />
            <span>Sell on DesiCart</span>
          </Link>
          <Link
            href={userEmail ? "/account" : "/login"}
            aria-label={userEmail ? "Account" : "Sign in"}
            className="text-fg hover:bg-surface-muted inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold sm:px-3"
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {userEmail ? "Account" : "Sign in"}
            </span>
          </Link>
          <Link
            href="/cart"
            className="bg-secondary text-secondary-fg inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold hover:opacity-90"
            aria-label="Shopping cart"
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span>Cart</span>
          </Link>
        </nav>
      </div>

      <div className="border-border border-t px-4 py-2 md:hidden">
        <form action="/search" method="get" role="search" className="relative">
          <Search
            className="text-fg-muted pointer-events-none absolute top-2.5 left-3 h-4 w-4"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="q"
            placeholder="Search products, brands & sellers..."
            aria-label="Search products on DesiCart"
            className="h-9 pr-16 pl-9 text-xs"
          />
          <button
            type="submit"
            className="bg-primary text-primary-fg absolute top-1 right-1 rounded-md px-2.5 py-1 text-xs font-semibold"
          >
            Go
          </button>
        </form>
      </div>
    </header>
  );
}
