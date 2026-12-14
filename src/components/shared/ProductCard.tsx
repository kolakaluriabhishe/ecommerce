import Image from "next/image";
import Link from "next/link";
import { PriceBlock } from "@/components/shared/PriceBlock";
import { RatingStars } from "@/components/shared/RatingStars";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface ProductCardItem {
  id: string;
  slug: string;
  title: string;
  brandName?: string | null;
  imageUrl?: string | null;
  pricePaise: bigint | number | string;
  mrpPaise: bigint | number | string;
  lowest30DayPaise?: bigint | number | string | null;
  ratingAvg?: number;
  ratingCount?: number;
  countryOfOrigin?: string | null;
  isSponsored?: boolean;
  inStock?: boolean;
}

export function ProductCard({
  product,
  className,
}: {
  product: ProductCardItem;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md",
        className,
      )}
    >
      <Link
        href={`/p/${product.slug}`}
        className="bg-surface-muted relative aspect-4/3 w-full overflow-hidden"
      >
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="text-fg-muted flex h-full w-full items-center justify-center text-xs font-medium">
            No image
          </div>
        )}
        {product.isSponsored ? (
          <Badge
            variant="default"
            className="bg-surface/90 absolute top-2 left-2 text-[10px] backdrop-blur-xs"
          >
            Sponsored
          </Badge>
        ) : null}
        {product.inStock === false ? (
          <Badge variant="danger" className="absolute top-2 right-2">
            Out of stock
          </Badge>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {product.brandName ? (
          <p className="text-fg-muted text-[11px] font-semibold tracking-wide uppercase">
            {product.brandName}
          </p>
        ) : null}
        <Link
          href={`/p/${product.slug}`}
          className="text-fg hover:text-primary line-clamp-2 text-sm font-semibold"
        >
          {product.title}
        </Link>
        <div className="flex items-center justify-between gap-2">
          {product.ratingAvg ? (
            <RatingStars
              rating={product.ratingAvg}
              count={product.ratingCount}
            />
          ) : (
            <span className="text-fg-muted text-[11px]">New listing</span>
          )}
          {product.countryOfOrigin ? (
            <span className="text-fg-muted text-[11px]">
              Origin: {product.countryOfOrigin}
            </span>
          ) : null}
        </div>
        <div className="mt-auto pt-1">
          <PriceBlock
            pricePaise={product.pricePaise}
            mrpPaise={product.mrpPaise}
            lowest30DayPaise={product.lowest30DayPaise}
            size="sm"
          />
        </div>
      </div>
    </Card>
  );
}
