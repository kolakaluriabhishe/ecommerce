"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordResetAction,
  type ActionResult,
} from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(requestPasswordResetAction, null);

  return (
    <Card className="space-y-5 p-6">
      <div className="space-y-1 text-center">
        <h1 className="text-fg text-2xl font-bold">Reset your password</h1>
        <p className="text-fg-muted text-xs">
          Enter your account email and we will send a recovery link.
        </p>
      </div>
      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="reset-email"
            className="text-fg text-xs font-semibold"
          >
            Email address
          </label>
          <Input
            id="reset-email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
          />
        </div>
        {state ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              state.ok ? "text-success" : "text-danger"
            }`}
          >
            {state.message}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Sending..." : "Send reset link"}
        </Button>
      </form>
      <p className="text-fg-muted text-center text-xs">
        <Link
          href="/login"
          className="text-primary inline-flex min-h-6 items-center font-semibold hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}
