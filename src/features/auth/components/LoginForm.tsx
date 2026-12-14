"use client";

import { KeyRound, Mail, Smartphone } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  sendMagicLinkAction,
  signInWithPasswordAction,
  type ActionResult,
} from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

type TabMode = "password" | "magic" | "phone";

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string;
}) {
  const [mode, setMode] = useState<TabMode>("password");
  const [pwState, pwAction, pwPending] = useActionState<
    ActionResult | null,
    FormData
  >(signInWithPasswordAction, null);
  const [magicState, magicAction, magicPending] = useActionState<
    ActionResult | null,
    FormData
  >(sendMagicLinkAction, null);

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState<ActionResult | null>(null);
  const [phoneBusy, setPhoneBusy] = useState(false);

  async function handleGoogleLogin() {
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
  }

  async function handleSendPhoneOtp() {
    if (!/^[6-9][0-9]{9}$/.test(phone.trim())) {
      setPhoneMsg({
        ok: false,
        message: "Enter a valid 10-digit Indian mobile number.",
      });
      return;
    }
    setPhoneBusy(true);
    setPhoneMsg(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      phone: `+91${phone.trim()}`,
    });
    setPhoneBusy(false);
    if (error) {
      setPhoneMsg({ ok: false, message: error.message });
      return;
    }
    setOtpSent(true);
    setPhoneMsg({ ok: true, message: "OTP sent to +91" + phone.trim() });
  }

  async function handleVerifyPhoneOtp() {
    if (!/^[0-9]{6}$/.test(otp.trim())) {
      setPhoneMsg({ ok: false, message: "Enter the 6-digit OTP." });
      return;
    }
    setPhoneBusy(true);
    setPhoneMsg(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      phone: `+91${phone.trim()}`,
      token: otp.trim(),
      type: "sms",
    });
    setPhoneBusy(false);
    if (error) {
      setPhoneMsg({ ok: false, message: error.message });
      return;
    }
    window.location.assign(nextPath);
  }

  return (
    <Card className="space-y-5 p-6">
      <div className="space-y-1 text-center">
        <h1 className="text-fg text-2xl font-bold">Sign in to DesiCart</h1>
        <p className="text-fg-muted text-xs">
          Access orders, wishlists, seller tools, or admin controls.
        </p>
      </div>

      {initialError ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger rounded-lg border px-3 py-2 text-xs font-medium"
        >
          {initialError}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Sign-in methods"
        className="bg-surface-muted grid grid-cols-3 gap-1 rounded-lg p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "password"}
          onClick={() => setMode("password")}
          className={`flex min-h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold ${
            mode === "password"
              ? "bg-surface text-fg shadow-xs"
              : "text-fg-muted hover:text-fg"
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "magic"}
          onClick={() => setMode("magic")}
          className={`flex min-h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold ${
            mode === "magic"
              ? "bg-surface text-fg shadow-xs"
              : "text-fg-muted hover:text-fg"
          }`}
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          Magic Link
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "phone"}
          onClick={() => setMode("phone")}
          className={`flex min-h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold ${
            mode === "phone"
              ? "bg-surface text-fg shadow-xs"
              : "text-fg-muted hover:text-fg"
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          Phone OTP
        </button>
      </div>

      {mode === "password" ? (
        <form action={pwAction} className="space-y-4">
          <input type="hidden" name="next" value={nextPath} />
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="text-fg text-xs font-semibold"
            >
              Email address
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="text-fg text-xs font-semibold"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-primary inline-flex min-h-6 items-center text-xs font-semibold hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </div>
          {pwState ? (
            <p
              role="alert"
              className={`text-xs font-medium ${
                pwState.ok ? "text-success" : "text-danger"
              }`}
            >
              {pwState.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={pwPending}>
            {pwPending ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      ) : null}

      {mode === "magic" ? (
        <form action={magicAction} className="space-y-4">
          <input type="hidden" name="next" value={nextPath} />
          <div className="space-y-1.5">
            <label
              htmlFor="magic-email"
              className="text-fg text-xs font-semibold"
            >
              Email address
            </label>
            <Input
              id="magic-email"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
            />
          </div>
          {magicState ? (
            <p
              role="status"
              className={`text-xs font-medium ${
                magicState.ok ? "text-success" : "text-danger"
              }`}
            >
              {magicState.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={magicPending}>
            {magicPending ? "Sending link..." : "Send Magic Sign-In Link"}
          </Button>
        </form>
      ) : null}

      {mode === "phone" ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="phone-input"
              className="text-fg text-xs font-semibold"
            >
              Indian mobile number (+91)
            </label>
            <Input
              id="phone-input"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
          </div>
          {otpSent ? (
            <div className="space-y-1.5">
              <label
                htmlFor="otp-input"
                className="text-fg text-xs font-semibold"
              >
                6-digit OTP
              </label>
              <Input
                id="otp-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
              />
            </div>
          ) : null}
          {phoneMsg ? (
            <p
              role="status"
              className={`text-xs font-medium ${
                phoneMsg.ok ? "text-success" : "text-danger"
              }`}
            >
              {phoneMsg.message}
            </p>
          ) : null}
          {otpSent ? (
            <Button
              type="button"
              className="w-full"
              onClick={handleVerifyPhoneOtp}
              disabled={phoneBusy}
            >
              {phoneBusy ? "Verifying..." : "Verify OTP"}
            </Button>
          ) : (
            <Button
              type="button"
              className="w-full"
              onClick={handleSendPhoneOtp}
              disabled={phoneBusy}
            >
              {phoneBusy ? "Sending OTP..." : "Send OTP"}
            </Button>
          )}
        </div>
      ) : null}

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <span className="border-border w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-surface text-fg-muted px-2">Or</span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={handleGoogleLogin}
      >
        Continue with Google
      </Button>

      <p className="text-fg-muted text-center text-xs">
        New to DesiCart?{" "}
        <Link
          href={`/signup?next=${encodeURIComponent(nextPath)}`}
          className="text-primary inline-flex min-h-6 items-center font-semibold hover:underline"
        >
          Create an account
        </Link>
      </p>
    </Card>
  );
}
