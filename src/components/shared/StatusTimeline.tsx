import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { formatIstDateTime } from "@/lib/date";
import { cn } from "@/lib/utils";

export interface TimelineStep {
  id: string;
  label: string;
  description?: string | null;
  timestamp?: string | null;
  state: "completed" | "current" | "upcoming" | "failed";
}

export function StatusTimeline({
  steps,
  className,
}: {
  steps: TimelineStep[];
  className?: string;
}) {
  return (
    <ol className={cn("space-y-4", className)}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        return (
          <li key={step.id} className="relative flex gap-3">
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-6 left-2.75 h-[calc(100%-0.5rem)] w-0.5",
                  step.state === "completed" ? "bg-success" : "bg-border",
                )}
              />
            ) : null}
            <span className="relative mt-0.5 shrink-0">
              {step.state === "completed" ? (
                <CheckCircle2 className="text-success h-6 w-6" />
              ) : step.state === "current" ? (
                <Clock className="text-primary h-6 w-6" />
              ) : step.state === "failed" ? (
                <XCircle className="text-danger h-6 w-6" />
              ) : (
                <Circle className="text-fg-muted h-6 w-6" />
              )}
            </span>
            <div className="flex flex-1 flex-col gap-0.5 pb-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-fg text-sm font-semibold">
                  {step.label}
                </span>
                {step.timestamp ? (
                  <time className="text-fg-muted text-xs">
                    {formatIstDateTime(step.timestamp)}
                  </time>
                ) : null}
              </div>
              {step.description ? (
                <p className="text-fg-muted text-xs">{step.description}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
