import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({
  rating,
  count,
  className,
}: {
  rating: number;
  count?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(5, rating));

  return (
    <div
      className={cn("inline-flex items-center gap-1.5 text-xs", className)}
      aria-label={`Rated ${clamped.toFixed(1)} out of 5${count !== undefined ? ` from ${count} reviews` : ""}`}
    >
      <span className="bg-success inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-white">
        <span>{clamped.toFixed(1)}</span>
        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
      </span>
      {count !== undefined ? (
        <span className="text-fg-muted">({count.toLocaleString("en-IN")})</span>
      ) : null}
    </div>
  );
}
