import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({
  href = "/",
  className,
  subtitle,
}: {
  href?: string;
  className?: string;
  subtitle?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none",
        className,
      )}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path
          d="M8 10.5H11.5L13.8 20.5H23.2L25 13.5H12.2"
          stroke="white"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15" cy="24.2" r="1.6" fill="white" />
        <circle cx="22" cy="24.2" r="1.6" fill="white" />
        <path
          d="M18.5 7.5C19.6 9.1 20.1 10.5 18.5 12C16.9 10.5 17.4 9.1 18.5 7.5Z"
          fill="#FDE68A"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-fg text-lg font-bold tracking-tight">
          Desi<span className="text-primary">Cart</span>
        </span>
        {subtitle ? (
          <span className="text-fg-muted text-[11px] font-medium">
            {subtitle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
