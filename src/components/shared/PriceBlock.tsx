import {
  calculateDiscountPercent,
  formatPaise,
  toBigIntPaise,
} from "@/lib/money";
import { cn } from "@/lib/utils";

export interface PriceBlockProps {
  pricePaise: bigint | number | string;
  mrpPaise: bigint | number | string;
  lowest30DayPaise?: bigint | number | string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PriceBlock({
  pricePaise,
  mrpPaise,
  lowest30DayPaise,
  size = "md",
  className,
}: PriceBlockProps) {
  const price = toBigIntPaise(pricePaise);
  const mrp = toBigIntPaise(mrpPaise);
  const discountPct = calculateDiscountPercent(mrp, price);

  const priceSize =
    size === "lg"
      ? "text-2xl font-bold"
      : size === "sm"
        ? "text-base font-bold"
        : "text-lg font-bold";

  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className={cn("text-fg font-mono", priceSize)}>
          {formatPaise(price, { omitZeroDecimals: true })}
        </span>
        {discountPct > 0 ? (
          <>
            <span className="text-fg-muted font-mono text-xs line-through">
              {formatPaise(mrp, { omitZeroDecimals: true })}
            </span>
            <span className="text-success text-xs font-semibold">
              {discountPct}% off
            </span>
          </>
        ) : null}
      </div>
      {discountPct > 0 && lowest30DayPaise != null ? (
        <p className="text-fg-muted text-[11px]">
          Lowest price in last 30 days:{" "}
          <span className="font-mono font-medium">
            {formatPaise(lowest30DayPaise, { omitZeroDecimals: true })}
          </span>
        </p>
      ) : null}
    </div>
  );
}
