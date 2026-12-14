import { Suspense } from "react";
import { MfaVerifyForm } from "@/features/auth/components/MfaVerifyForm";
import { requirePageAuth } from "@/lib/auth/guards";
import { sanitizeNextUrl } from "@/lib/auth/redirect";

async function MfaVerifyContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextUrl(sp.next, "/admin");
  await requirePageAuth(`/mfa-verify?next=${encodeURIComponent(nextPath)}`);
  return <MfaVerifyForm nextPath={nextPath} />;
}

export default function MfaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-72 animate-pulse rounded-xl" />}
    >
      <MfaVerifyContent searchParams={searchParams} />
    </Suspense>
  );
}
