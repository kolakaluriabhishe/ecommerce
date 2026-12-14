import Link from "next/link";
import { BrandMark } from "@/components/shared/BrandMark";

export function StoreFooter() {
  return (
    <footer className="border-border bg-surface mt-auto border-t pt-10 pb-20 md:pb-10">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <BrandMark />
          <p className="text-fg-muted text-xs leading-relaxed">
            DesiCart Marketplace Pvt. Ltd. — Verified Indian sellers,
            transparent 30-day price history, and GST-compliant invoicing.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <h2 className="text-fg font-bold tracking-wider uppercase">
            Shop &amp; Trust
          </h2>
          <ul className="text-fg-muted space-y-1">
            <li>
              <Link
                href="/search"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Browse Catalogue
              </Link>
            </li>
            <li>
              <Link
                href="/pages/ranking-factors"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Search Ranking Factors
              </Link>
            </li>
            <li>
              <Link
                href="/pages/dark-pattern-audit"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Dark-Pattern Self-Audit
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <h2 className="text-fg font-bold tracking-wider uppercase">
            Portals
          </h2>
          <ul className="text-fg-muted space-y-1">
            <li>
              <Link
                href="/seller"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Seller Panel
              </Link>
            </li>
            <li>
              <Link
                href="/account/orders"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Track Orders
              </Link>
            </li>
            <li>
              <Link
                href="/account/support"
                className="hover:text-primary inline-flex min-h-7 items-center"
              >
                Support &amp; Grievances
              </Link>
            </li>
          </ul>
        </div>

        <div className="text-fg-muted space-y-2 text-xs">
          <h2 className="text-fg font-bold tracking-wider uppercase">
            Customer Care &amp; Grievance
          </h2>
          <p>Care Email: care@desicart.in</p>
          <p>Grievance Officer: grievance@desicart.in</p>
          <p>Registered Office: Bengaluru, Karnataka 560001</p>
        </div>
      </div>
    </footer>
  );
}
