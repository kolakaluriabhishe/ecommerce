"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/features/auth/actions";
import {
  advanceShipmentAction,
  cancelOrderItemAction,
  createTicketAction,
  fileGrievanceAction,
  requestReturnAction,
} from "@/features/orders/actions";

export function CancelItemForm({ orderItemId }: { orderItemId: string }) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(cancelOrderItemAction, null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <Input
        name="reason"
        placeholder="Reason for cancellation"
        required
        className="h-8 max-w-56 text-xs"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Cancelling..." : "Cancel Item"}
      </Button>
      {state ? (
        <span
          className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function RequestReturnForm({ orderItemId }: { orderItemId: string }) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(requestReturnAction, null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <select
        name="type"
        defaultValue="return"
        aria-label="Return type"
        className="border-border bg-surface text-fg h-8 rounded-lg border px-2 text-xs"
      >
        <option value="return">Return &amp; Refund</option>
        <option value="replace">Replace</option>
        <option value="exchange">Exchange</option>
      </select>
      <Input
        name="reason"
        placeholder="Describe issue (min 5 chars)"
        required
        className="h-8 max-w-60 text-xs"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Submitting..." : "Request Return"}
      </Button>
      {state ? (
        <span
          className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function AdvanceShipmentForm({
  shipmentId,
  orderNo,
  currentStatus,
}: {
  shipmentId: string;
  orderNo: string;
  currentStatus: string;
}) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(advanceShipmentAction, null);

  const nextOptions: Record<string, string[]> = {
    placed: ["confirmed"],
    confirmed: ["packed"],
    packed: ["shipped"],
    shipped: ["out_for_delivery"],
    out_for_delivery: ["delivered", "delivery_failed"],
  };
  const choices = nextOptions[currentStatus] ?? [];
  if (choices.length === 0) return null;

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="shipmentId" value={shipmentId} />
      <input type="hidden" name="orderNo" value={orderNo} />
      <select
        name="toStatus"
        aria-label="Next shipment status"
        className="border-border bg-surface text-fg h-8 rounded-lg border px-2 text-xs"
      >
        {choices.map((c) => (
          <option key={c} value={c}>
            Mark {c.replaceAll("_", " ")}
          </option>
        ))}
      </select>
      {choices.includes("delivered") ? (
        <Input
          name="otp"
          placeholder="Delivery OTP"
          maxLength={6}
          className="h-8 w-28 text-xs"
        />
      ) : null}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Updating..." : "Update"}
      </Button>
      {state ? (
        <span
          className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function SupportAndGrievanceForms() {
  const [tState, tAction, tPending] = useActionState<
    ActionResult | null,
    FormData
  >(createTicketAction, null);
  const [gState, gAction, gPending] = useActionState<
    ActionResult | null,
    FormData
  >(fileGrievanceAction, null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        action={tAction}
        className="border-border bg-surface space-y-3 rounded-xl border p-5"
      >
        <h2 className="text-fg text-base font-bold">Open Support Ticket</h2>
        <Input name="subject" placeholder="Subject" required />
        <select
          name="category"
          aria-label="Ticket category"
          className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 text-sm"
        >
          <option value="order_delivery">Order / Delivery</option>
          <option value="payment_refund">Payment / Refund</option>
          <option value="seller_issue">Seller / Counterfeit</option>
        </select>
        <textarea
          name="message"
          rows={3}
          required
          placeholder="How can we help?"
          className="border-border bg-surface text-fg w-full rounded-lg border p-3 text-sm"
        />
        <Button type="submit" disabled={tPending}>
          {tPending ? "Sending..." : "Create Ticket"}
        </Button>
        {tState ? (
          <p
            className={`text-xs ${tState.ok ? "text-success" : "text-danger"}`}
          >
            {tState.message}
          </p>
        ) : null}
      </form>

      <form
        action={gAction}
        className="border-border bg-surface space-y-3 rounded-xl border p-5"
      >
        <h2 className="text-fg text-base font-bold">
          File Statutory Grievance (NCH Ready)
        </h2>
        <Input name="subject" placeholder="Grievance summary" required />
        <Input
          name="nchReference"
          placeholder="Optional National Consumer Helpline (NCH) docket #"
        />
        <textarea
          name="details"
          rows={3}
          required
          placeholder="Describe your grievance for our Grievance Officer..."
          className="border-border bg-surface text-fg w-full rounded-lg border p-3 text-sm"
        />
        <Button type="submit" variant="secondary" disabled={gPending}>
          {gPending ? "Registering..." : "Register Grievance"}
        </Button>
        {gState ? (
          <p
            className={`text-xs ${gState.ok ? "text-success" : "text-danger"}`}
          >
            {gState.message}
          </p>
        ) : null}
      </form>
    </div>
  );
}
