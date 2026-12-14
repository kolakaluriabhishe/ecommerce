import { Suspense } from "react";
import { SignupForm } from "@/features/auth/components/SignupForm";
import { sanitizeNextUrl } from "@/lib/auth/redirect";

async function SignupContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  return <SignupForm nextPath={sanitizeNextUrl(sp.next, "/account")} />;
}

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-96 animate-pulse rounded-xl" />}
    >
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}
