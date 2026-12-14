import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PriceBlock } from "@/components/shared/PriceBlock";
import { ProductCard } from "@/components/shared/ProductCard";
import { RatingStars } from "@/components/shared/RatingStars";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PincodeChecker } from "@/features/catalog/components/PincodeChecker";
import { getCachedProductBySlug } from "@/features/catalog/queries";
import { AddToCartButton } from "@/features/cart/components/AddToCartButton";
import { formatPaise } from "@/lib/money";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCachedProductBySlug(slug);
  if (!data) return { title: "Product Not Found" };

  return {
    title: data.product.title,
    description:
      data.product.description.slice(0, 155) ||
      `Buy ${data.product.title} from verified Indian sellers on DesiCart.`,
    openGraph: {
      title: data.product.title,
      description: data.product.description.slice(0, 155),
    },
  };
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCachedProductBySlug(slug);
  if (!data) notFound();

  const {
    product,
    category,
    brand,
    returnPolicy,
    media,
    listings,
    inventory,
    lowest30dMap,
    sellerProfiles,
    similar,
  } = data;

  const primaryListing = listings[0] ?? null;
  const sellerMap = new Map(sellerProfiles.map((s) => [s.seller_id, s]));

  const stockForListing = (listingId: string) =>
    inventory
      .filter((i) => i.listing_id === listingId)
      .reduce((sum, i) => sum + Math.max(0, i.on_hand - i.reserved), 0);

  const lowest30dForListing = (listingId: string, fallback: number) =>
    lowest30dMap[listingId] ?? fallback;

  const primarySeller = primaryListing
    ? sellerMap.get(primaryListing.seller_id)
    : null;
  const primaryStock = primaryListing ? stockForListing(primaryListing.id) : 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    brand: brand ? { "@type": "Brand", name: brand.name } : undefined,
    aggregateRating:
      product.rating_count > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: product.rating_avg,
            reviewCount: product.rating_count,
          }
        : undefined,
    offers: primaryListing
      ? {
          "@type": "Offer",
          priceCurrency: "INR",
          price: (primaryListing.price_paise / 100).toFixed(2),
          availability:
            primaryStock > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        }
      : undefined,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="text-fg-muted text-xs">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        {category ? (
          <>
            /{" "}
            <Link href={`/c/${category.slug}`} className="hover:text-primary">
              {category.name}
            </Link>{" "}
          </>
        ) : null}
        / <span className="text-fg font-semibold">{product.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="border-border bg-surface-muted relative aspect-square overflow-hidden rounded-2xl border">
            {media[0]?.path ? (
              <Image
                src={media[0].path}
                alt={media[0].alt || product.title}
                fill
                priority
                className="object-cover"
              />
            ) : (
              <div className="text-fg-muted flex h-full items-center justify-center text-sm">
                Product gallery ready
              </div>
            )}
          </div>
          {media.length > 1 ? (
            <div className="grid grid-cols-5 gap-2">
              {media.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="border-border bg-surface-muted relative aspect-square overflow-hidden rounded-lg border"
                >
                  <Image
                    src={m.path}
                    alt={m.alt || product.title}
                    fill
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {brand ? <Badge variant="primary">{brand.name}</Badge> : null}
              <Badge>Origin: {product.country_of_origin}</Badge>
            </div>
            <h1 className="text-fg text-2xl font-extrabold sm:text-3xl">
              {product.title}
            </h1>
            {product.rating_count > 0 ? (
              <RatingStars
                rating={Number(product.rating_avg)}
                count={product.rating_count}
              />
            ) : null}
          </div>

          {primaryListing ? (
            <>
              <PriceBlock
                pricePaise={primaryListing.price_paise}
                mrpPaise={primaryListing.mrp_paise}
                lowest30DayPaise={lowest30dForListing(
                  primaryListing.id,
                  primaryListing.price_paise,
                )}
                size="lg"
              />
              <AddToCartButton
                listingId={primaryListing.id}
                disabled={primaryStock <= 0}
              />
            </>
          ) : (
            <p className="text-danger text-sm font-semibold">
              Currently unavailable
            </p>
          )}

          <PincodeChecker />

          <Card className="space-y-2 p-4 text-xs">
            <h2 className="text-fg font-bold">
              Statutory &amp; Seller Disclosure
            </h2>
            <p className="text-fg-muted">
              Country of Origin:{" "}
              <span className="text-fg font-semibold">
                {product.country_of_origin}
              </span>
            </p>
            {product.importer_details ? (
              <p className="text-fg-muted">
                Importer: {product.importer_details}
              </p>
            ) : null}
            {primarySeller ? (
              <p className="text-fg-muted">
                Sold by:{" "}
                <Link
                  href={`/s/${primarySeller.slug}`}
                  className="text-primary font-semibold hover:underline"
                >
                  {primarySeller.display_name}
                </Link>{" "}
                {primarySeller.gstin ? `(GSTIN: ${primarySeller.gstin})` : ""}
              </p>
            ) : null}
            {returnPolicy ? (
              <p className="text-fg-muted">
                Returns: {returnPolicy.name} ({returnPolicy.window_days} days)
              </p>
            ) : null}
            {product.warranty ? (
              <p className="text-fg-muted">Warranty: {product.warranty}</p>
            ) : null}
          </Card>

          {listings.length > 1 ? (
            <Card className="space-y-2 p-4 text-xs">
              <h2 className="text-fg font-bold">
                Other Sellers ({listings.length - 1})
              </h2>
              <ul className="divide-border divide-y">
                {listings.slice(1).map((l) => {
                  const sp = sellerMap.get(l.seller_id);
                  return (
                    <li
                      key={l.id}
                      className="flex items-center justify-between py-2"
                    >
                      <span>{sp?.display_name ?? "Verified Seller"}</span>
                      <span className="font-mono font-bold">
                        {formatPaise(l.price_paise)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          <div className="space-y-2">
            <h2 className="text-fg text-sm font-bold">Description</h2>
            <p className="text-fg-muted text-sm leading-relaxed">
              {product.description ||
                "Detailed specifications provided by the seller."}
            </p>
          </div>
        </div>
      </div>

      {similar.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-fg text-xl font-bold">Similar Products</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {similar.map((item) => (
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
        </section>
      ) : null}
    </div>
  );
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-7xl p-8">Loading product...</div>}
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
