"use client";

import { MapPin } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  checkPincodeServiceabilityAction,
  type PincodeCheckResult,
} from "@/features/catalog/actions";

export function PincodeChecker() {
  const [pincode, setPincode] = useState("");
  const [result, setResult] = useState<PincodeCheckResult | null>(null);
  const [pending, startCheck] = useTransition();

  function handleCheck() {
    startCheck(async () => {
      const res = await checkPincodeServiceabilityAction(pincode);
      setResult(res);
    });
  }

  return (
    <div className="border-border bg-surface-muted/40 space-y-2 rounded-xl border p-4">
      <div className="text-fg flex items-center gap-1.5 text-xs font-bold">
        <MapPin className="text-primary h-4 w-4" aria-hidden="true" />
        <span>Check Delivery &amp; COD by PIN Code</span>
      </div>
      <div className="flex gap-2">
        <Input
          value={pincode}
          onChange={(e) => setPincode(e.target.value)}
          placeholder="e.g. 560001"
          maxLength={6}
          inputMode="numeric"
          aria-label="Delivery PIN code"
          className="max-w-40"
        />
        <Button
          type="button"
          size="md"
          variant="outline"
          onClick={handleCheck}
          disabled={pending}
        >
          {pending ? "Checking..." : "Check"}
        </Button>
      </div>
      {result ? (
        <p
          role="status"
          className={`text-xs font-medium ${
            result.serviceable ? "text-success" : "text-danger"
          }`}
        >
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
