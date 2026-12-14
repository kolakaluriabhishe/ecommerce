"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction, type ActionResult } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function SignupForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(signUpAction, null);

  return (
    <Card className="space-y-5 p-6">
      <div className="space-y-1 text-center">
        <h1 className="text-fg text-2xl font-bold">Create DesiCart Account</h1>
        <p className="text-fg-muted text-xs">
          Shop verified Indian sellers with transparent pricing.
        </p>
      </div>

      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />
        <div className="space-y-1.5">
          <label
            htmlFor="signup-name"
            className="text-fg text-xs font-semibold"
          >
            Full name
          </label>
          <Input
            id="signup-name"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            placeholder="Aarav Verma"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="signup-email"
            className="text-fg text-xs font-semibold"
          >
            Email address
          </label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="signup-password"
            className="text-fg text-xs font-semibold"
          >
            Password (minimum 8 characters)
          </label>
          <Input
            id="signup-password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="••••••••"
          />
        </div>

        {/* Never pre-ticked: explicit user consent (Section 13 compliance) */}
        <div className="space-y-2.5 pt-1">
          <label className="text-fg flex min-h-7 cursor-pointer items-start gap-2.5 text-xs">
            <input
              type="checkbox"
              name="acceptTerms"
              required
              className="border-border accent-primary mt-0.5 h-4 w-4 rounded"
            />
            <span>I accept the DesiCart Terms of Use and Privacy Policy.</span>
          </label>
          <label className="text-fg-muted flex min-h-7 cursor-pointer items-start gap-2.5 text-xs">
            <input
              type="checkbox"
              name="marketingConsent"
              className="border-border accent-primary mt-0.5 h-4 w-4 rounded"
            />
            <span>
              Send me optional offers and updates by email (you can opt out
              anytime).
            </span>
          </label>
        </div>

        {state ? (
          <p
            role={state.ok ? "status" : "alert"}
            className={`text-xs font-medium ${
              state.ok ? "text-success" : "text-danger"
            }`}
          >
            {state.message}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Creating account..." : "Create Account"}
        </Button>
      </form>

      <p className="text-fg-muted text-center text-xs">
        Already have an account?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          className="text-primary inline-flex min-h-6 items-center font-semibold hover:underline"
        >
          Sign in
        </Link>
      </p>
    </Card>
  );
}
