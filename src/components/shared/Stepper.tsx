import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepItem {
  id: string;
  label: string;
}

export function Stepper({
  steps,
  currentStepIndex,
  className,
}: {
  steps: StepItem[];
  currentStepIndex: number;
  className?: string;
}) {
  return (
    <nav aria-label="Progress" className={cn("w-full", className)}>
      <ol className="flex items-center justify-between gap-2">
        {steps.map((step, idx) => {
          const isCompleted = idx < currentStepIndex;
          const isCurrent = idx === currentStepIndex;
          return (
            <li
              key={step.id}
              className="flex flex-1 items-center gap-2"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  isCompleted
                    ? "border-success bg-success text-white"
                    : isCurrent
                      ? "border-primary bg-primary text-primary-fg"
                      : "border-border bg-surface text-fg-muted",
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <span
                className={cn(
                  "hidden text-xs font-semibold sm:inline",
                  isCurrent ? "text-fg" : "text-fg-muted",
                )}
              >
                {step.label}
              </span>
              {idx < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 flex-1",
                    isCompleted ? "bg-success" : "bg-border",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
