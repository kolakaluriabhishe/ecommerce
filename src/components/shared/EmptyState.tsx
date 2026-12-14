import { PackageOpen } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-8 text-center",
        className,
      )}
    >
      <div className="bg-surface-muted text-primary flex h-12 w-12 items-center justify-center rounded-full">
        {icon ?? <PackageOpen className="h-6 w-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <h3 className="text-fg text-base font-bold">{title}</h3>
        <p className="text-fg-muted max-w-md text-sm">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </Card>
  );
}
