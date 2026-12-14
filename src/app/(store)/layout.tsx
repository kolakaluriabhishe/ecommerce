import { Suspense, type ReactNode } from "react";
import { MobileBottomNav } from "@/components/shared/MobileBottomNav";
import { StoreFooter } from "@/components/shared/StoreFooter";
import { StoreHeader } from "@/components/shared/StoreHeader";
import { createClient } from "@/lib/supabase/server";

async function StoreHeaderWithAuth() {
  let userEmail: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims as { email?: string } | undefined;
    userEmail = claims?.email ?? null;
  } catch {
    userEmail = null;
  }

  return <StoreHeader userEmail={userEmail} />;
}

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<StoreHeader userEmail={null} />}>
        <StoreHeaderWithAuth />
      </Suspense>
      <main id="main-content" className="flex-1 pb-16 md:pb-0">
        {children}
      </main>
      <StoreFooter />
      <Suspense fallback={null}>
        <MobileBottomNav />
      </Suspense>
    </div>
  );
}
