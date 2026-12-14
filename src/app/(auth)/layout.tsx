import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-bg flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6">
        <BrandMark subtitle="Secure Marketplace Access" />
      </div>
      <main id="main-content" className="w-full max-w-md">
        {children}
      </main>
    </div>
  );
}
