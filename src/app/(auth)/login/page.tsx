import { Suspense } from "react";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { sanitizeNextUrl } from "@/lib/auth/redirect";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextUrl(sp.next, "/account");
  const initialError =
    sp.error === "verification_failed"
      ? "Your verification link expired or was invalid. Please try again."
      : sp.error === "oauth_failed"
        ? "Google sign-in could not be completed. Please try again."
        : undefined;

  return <LoginForm nextPath={nextPath} initialError={initialError} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="bg-surface h-96 animate-pulse rounded-xl" />}
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
