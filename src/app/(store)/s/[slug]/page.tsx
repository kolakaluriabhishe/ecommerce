import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RatingStars } from "@/components/shared/RatingStars";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCachedSellerPublicProfile } from "@/features/catalog/queries";

async function SellerProfileContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const seller = await getCachedSellerPublicProfile(slug);
  if (!seller) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="success">Verified DesiCart Seller</Badge>
            <h1 className="text-fg mt-2 text-2xl font-extrabold">
              {seller.display_name}
            </h1>
          </div>
          <RatingStars
            rating={Number(seller.rating_avg)}
            count={seller.rating_count}
          />
        </div>

        <dl className="border-border grid gap-3 border-t pt-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-fg-muted font-semibold">Seller ID</dt>
            <dd className="text-fg font-mono">{seller.seller_id}</dd>
          </div>
          <div>
            <dt className="text-fg-muted font-semibold">GSTIN</dt>
            <dd className="text-fg font-mono">
              {seller.gstin ?? "Registered"}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted font-semibold">Support Email</dt>
            <dd className="text-fg">
              {seller.support_email ?? "Via DesiCart Support"}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted font-semibold">Website</dt>
            <dd className="text-fg">{seller.support_website ?? "—"}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

export default function SellerStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-4xl p-8">Loading seller...</div>}
    >
      <SellerProfileContent params={params} />
    </Suspense>
  );
}
