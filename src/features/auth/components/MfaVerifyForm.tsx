"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function MfaVerifyForm({ nextPath }: { nextPath: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setBusy(true);
    setError(null);
    const supabase = createClient();

    const { data: factorsData, error: listError } =
      await supabase.auth.mfa.listFactors();
    if (listError) {
      setBusy(false);
      setError(listError.message);
      return;
    }

    const totpFactor = factorsData.totp.find((f) => f.status === "verified");
    if (!totpFactor) {
      setBusy(false);
      setError(
        "No verified TOTP factor found. Enroll TOTP in Account Security first.",
      );
      return;
    }

    const { data: challengeData, error: challengeError } =
      await supabase.auth.mfa.challenge({ factorId: totpFactor.id });
    if (challengeError) {
      setBusy(false);
      setError(challengeError.message);
      return;
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId: totpFactor.id,
      challengeId: challengeData.id,
      code: code.trim(),
    });

    setBusy(false);
    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    window.location.assign(nextPath);
  }

  return (
    <Card className="space-y-5 p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="bg-primary/12 text-primary flex h-11 w-11 items-center justify-center rounded-full">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-fg text-xl font-bold">
          Two-Factor Verification Required
        </h1>
        <p className="text-fg-muted text-xs">
          Enter the 6-digit TOTP code from your authenticator app to unlock
          admin access (`aal2`).
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="mfa-code" className="text-fg text-xs font-semibold">
            Authenticator code
          </label>
          <Input
            id="mfa-code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            required
          />
        </div>
        {error ? (
          <p role="alert" className="text-danger text-xs font-medium">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Verifying..." : "Verify & Continue"}
        </Button>
      </form>

      <p className="text-fg-muted text-center text-xs">
        Need to enroll TOTP first?{" "}
        <Link
          href="/account/security"
          className="text-primary inline-flex min-h-6 items-center font-semibold hover:underline"
        >
          Open Security Settings
        </Link>
      </p>
    </Card>
  );
}
