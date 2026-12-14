import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "bg-surface-muted text-fg border border-border",
        primary: "bg-primary/12 text-primary border border-primary/25",
        accent: "bg-accent/12 text-accent border border-accent/25",
        success: "bg-success/12 text-success border border-success/25",
        warning: "bg-warning/12 text-warning border border-warning/25",
        danger: "bg-danger/12 text-danger border border-danger/25",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
