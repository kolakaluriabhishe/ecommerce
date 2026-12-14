"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  updatePasswordAction,
  type ActionResult,
} from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(updatePasswordAction, null);

  return (
    <Card className="space-y-5 p-6">
      <div className="space-y-1 text-center">
        <h1 className="text-fg text-2xl font-bold">Choose a new password</h1>
        <p className="text-fg-muted text-xs">
          Use at least 8 characters with a mix of letters and numbers.
        </p>
      </div>
      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="new-password"
            className="text-fg text-xs font-semibold"
          >
            New password
          </label>
          <Input
            id="new-password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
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
          {pending ? "Updating..." : "Update password"}
        </Button>
      </form>
      <p className="text-fg-muted text-center text-xs">
        <Link
          href="/account"
          className="text-primary inline-flex min-h-6 items-center font-semibold hover:underline"
        >
          Go to Account
        </Link>
      </p>
    </Card>
  );
}
