import {
  ArrowRight,
  ReceiptText,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const platformPillars = [
  {
    icon: ShieldCheck,
    title: "30-Day Price Transparency",
    description:
      "Every discounted offer displays its genuine 30-day lowest price from Postgres price history.",
  },
  {
    icon: ReceiptText,
    title: "Exact GST & Seller Invoices",
    description:
      "Intra-state CGST+SGST and inter-state IGST calculated in integer paise with downloadable PDF invoices.",
  },
  {
    icon: Store,
    title: "Multi-Seller Marketplace",
    description:
      "Verified Indian MSMEs and brands with independent KYC, pickup locations, and transparent settlements.",
  },
  {
    icon: Truck,
    title: "Pan-India PIN Code Logistics",
    description:
      "Real-time stock reservations, multi-seller shipment tracking, OTP delivery proof, and seamless returns.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <section className="border-border bg-secondary text-secondary-fg relative overflow-hidden rounded-2xl border p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <Badge variant="primary" className="bg-primary text-primary-fg">
            Made for India
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Honest multi-vendor shopping across India.
          </h1>
          <p className="text-sm leading-relaxed text-white/85 sm:text-base">
            Explore verified sellers, clear country-of-origin disclosures, and
            GST-compliant billing—without dark patterns or hidden fees.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/search"
              className="bg-primary text-primary-fg hover:bg-primary-hover inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold"
            >
              <span>Browse Marketplace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/seller"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20"
            >
              <span>Become a Seller</span>
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="pillars-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="pillars-heading" className="text-fg text-xl font-bold">
            Built on Trust &amp; Transparency
          </h2>
          <Link
            href="/api/health"
            className="text-primary inline-flex min-h-7 items-center px-1 text-xs font-semibold hover:underline"
          >
            System Health
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platformPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title} className="space-y-2.5 p-5">
                <div className="bg-primary/12 text-primary flex h-10 w-10 items-center justify-center rounded-lg">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-fg text-sm font-bold">{pillar.title}</h3>
                <p className="text-fg-muted text-xs leading-relaxed">
                  {pillar.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
