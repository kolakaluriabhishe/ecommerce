"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/features/auth/actions";
import {
  adminCreateRefundAction,
  adminGenerateSettlementAction,
} from "@/features/orders/actions";

export function AdminFinanceControls() {
  const [refState, refAction, refPending] = useActionState<
    ActionResult | null,
    FormData
  >(adminCreateRefundAction, null);
  const [setState, setAction, setPending] = useActionState<
    ActionResult | null,
    FormData
  >(adminGenerateSettlementAction, null);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">Issue Buyer Refund</h2>
        <form action={refAction} className="space-y-3">
          <Input name="orderId" placeholder="Order UUID" required />
          <Input name="orderItemId" placeholder="Order Item UUID (optional)" />
          <Input
            name="amountPaise"
            type="number"
            min={1}
            placeholder="Amount in paise"
            required
          />
          <Input name="reason" placeholder="Audit reason" required />
          <Button type="submit" size="sm" disabled={refPending}>
            {refPending ? "Refunding..." : "Process Refund"}
          </Button>
          {refState ? (
            <p
              className={`text-xs ${
                refState.ok ? "text-success" : "text-danger"
              }`}
            >
              {refState.message}
            </p>
          ) : null}
        </form>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">
          Generate Seller Settlement
        </h2>
        <form action={setAction} className="space-y-3">
          <Input name="sellerId" placeholder="Seller UUID" required />
          <Button type="submit" size="sm" disabled={setPending}>
            {setPending ? "Generating..." : "Run Settlement"}
          </Button>
          {setState ? (
            <p
              className={`text-xs ${
                setState.ok ? "text-success" : "text-danger"
              }`}
            >
              {setState.message}
            </p>
          ) : null}
        </form>
      </Card>
    </div>
  );
}
