import { ArrowRight, ReceiptText, ShieldCheck, Store, Truck } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProductCard } from "@/components/shared/ProductCard";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCachedHomeCatalog } from "@/features/catalog/queries";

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

export default async function HomePage() {
  let categories: { id: string; name: string; slug: string }[] = [];
  let featuredProducts: Awaited<ReturnType<typeof getCachedHomeCatalog>>["featuredProducts"] = [];

  try {
    const data = await getCachedHomeCatalog();
    categories = data.categories;
    featuredProducts = data.featuredProducts;
  } catch {
    categories = [];
    featuredProducts = [];
  }

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <section className="relative overflow-hidden rounded-2xl border border-border bg-secondary p-6 text-secondary-fg sm:p-10">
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
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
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

      {categories.length > 0 ? (
        <section aria-labelledby="categories-heading" className="space-y-4">
          <h2 id="categories-heading" className="text-xl font-bold text-fg">
            Shop by Category
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/c/${cat.slug}`}
                className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-border bg-surface p-3 text-center text-xs font-semibold text-fg transition-colors hover:border-primary hover:text-primary"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="featured-heading" className="text-xl font-bold text-fg">
            Featured Marketplace Picks
          </h2>
          <Link
            href="/search"
            className="inline-flex min-h-7 items-center px-1 text-xs font-semibold text-primary hover:underline"
          >
            View All
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <EmptyState
            title="Catalogue is ready for sellers"
            description="Run the seed script or approve seller listings in Admin to showcase live products here."
            action={
              <Link
                href="/seller/onboarding"
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-fg"
              >
                Onboard a Seller
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {featuredProducts.map((item) => (
              <ProductCard
                key={item.product_id}
                product={{
                  id: item.product_id,
                  slug: item.slug,
                  title: item.title,
                  brandName: item.brand_name,
                  imageUrl: item.image_path,
                  pricePaise: item.price_paise,
                  mrpPaise: item.mrp_paise,
                  lowest30DayPaise: item.lowest_30d_paise,
                  ratingAvg: Number(item.rating_avg),
                  ratingCount: item.rating_count,
                  countryOfOrigin: item.country_of_origin,
                  inStock: item.available_stock > 0,
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="pillars-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="pillars-heading" className="text-xl font-bold text-fg">
            Built on Trust &amp; Transparency
          </h2>
          <Link
            href="/api/health"
            className="inline-flex min-h-7 items-center px-1 text-xs font-semibold text-primary hover:underline"
          >
            System Health
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platformPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title} className="space-y-2.5 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-fg">{pillar.title}</h3>
                <p className="text-xs leading-relaxed text-fg-muted">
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
