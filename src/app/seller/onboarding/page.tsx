import { Suspense } from "react";
import { OnboardingWizard } from "@/features/seller/components/SellerForms";
import { requirePageAuth } from "@/lib/auth/guards";

async function OnboardingContent() {
  await requirePageAuth("/seller/onboarding");
  return <OnboardingWizard />;
}

export default function SellerOnboardingPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-surface" />}>
      <OnboardingContent />
    </Suspense>
  );
}
