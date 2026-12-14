import Link from "next/link";
import { BrandMark } from "@/components/shared/BrandMark";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <BrandMark />
      <h1 className="text-fg text-3xl font-extrabold tracking-tight">
        Page not found
      </h1>
      <p className="text-fg-muted text-sm">
        The product, store, or page you requested could not be found.
      </p>
      <Link
        href="/"
        className="bg-primary text-primary-fg hover:bg-primary-hover inline-flex h-10 items-center justify-center rounded-lg px-5 text-sm font-semibold"
      >
        Back to DesiCart Home
      </Link>
    </main>
  );
}
