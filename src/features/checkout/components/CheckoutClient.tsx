"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Stepper } from "@/components/shared/Stepper";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  placeOrderAction,
  verifyCheckoutPaymentAction,
} from "@/features/checkout/actions";
import { formatPaise } from "@/lib/money";
import type { Tables } from "@/types/database";

const steps = [
  { id: "address", label: "Address" },
  { id: "payment", label: "Payment" },
  { id: "confirm", label: "Complete" },
];

export function CheckoutClient({
  addresses,
  initialGrandTotalPaise,
}: {
  addresses: Tables<"addresses">[];
  initialGrandTotalPaise: number;
}) {
  const router = useRouter();
  const [selectedAddressId, setSelectedAddressId] = useState(
    addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? "",
  );
  const [paymentMethod, setPaymentMethod] = useState<
    "upi" | "card" | "netbanking" | "cod"
  >("upi");
  const [couponCode, setCouponCode] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : "idem-fallback",
  );
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    orderNo: string;
    providerOrderId: string;
    mockPaymentId?: string;
    mockSignature?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  function handlePlaceOrder() {
    if (!selectedAddressId) {
      setError("Please add and select a delivery address first.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await placeOrderAction({
        addressId: selectedAddressId,
        paymentMethod,
        couponCode: couponCode.trim() || undefined,
        idempotencyKey,
      });

      if (!res.ok || !res.orderId) {
        setError(res.message);
        return;
      }

      if (paymentMethod === "cod") {
        router.push(`/checkout/success/${res.orderId}`);
        return;
      }

      if (res.gatewayOrder) {
        setPendingOrder({
          orderId: res.orderId,
          orderNo: res.orderNo ?? "",
          providerOrderId: res.gatewayOrder.providerOrderId,
          mockPaymentId: res.gatewayOrder.mockPaymentId,
          mockSignature: res.gatewayOrder.mockSignature,
        });
      }
    });
  }

  function handleConfirmMockPayment(simulateFail: boolean) {
    if (!pendingOrder) return;
    if (simulateFail) {
      setError(
        "Payment failed (simulated). Retry payment below—no duplicate order will be created.",
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const verify = await verifyCheckoutPaymentAction({
        orderId: pendingOrder.orderId,
        providerOrderId: pendingOrder.providerOrderId,
        providerPaymentId:
          pendingOrder.mockPaymentId ?? `pay_${pendingOrder.orderNo}`,
        signature: pendingOrder.mockSignature ?? "invalid",
      });
      if (!verify.ok) {
        setError(verify.message);
        return;
      }
      router.push(`/checkout/success/${pendingOrder.orderId}`);
    });
  }

  return (
    <div className="space-y-6">
      <Stepper steps={steps} currentStepIndex={pendingOrder ? 1 : 0} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-fg text-base font-bold">
                1. Delivery Address
              </h2>
              <Link
                href="/account/addresses"
                className="text-primary text-xs font-semibold hover:underline"
              >
                Manage Addresses
              </Link>
            </div>
            {addresses.length === 0 ? (
              <p className="text-danger text-xs">
                No saved addresses.{" "}
                <Link href="/account/addresses" className="underline">
                  Add a delivery address
                </Link>{" "}
                to continue.
              </p>
            ) : (
              <div className="space-y-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className="border-border flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs"
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="accent-primary mt-0.5"
                    />
                    <span>
                      <strong className="text-fg">{addr.name}</strong> —{" "}
                      {addr.line1}, {addr.city}, {addr.state_code}{" "}
                      <span className="font-mono">{addr.pincode}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-fg text-base font-bold">2. Payment Method</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["upi", "card", "netbanking", "cod"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`min-h-10 rounded-lg border px-3 text-xs font-semibold uppercase ${
                    paymentMethod === m
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface text-fg"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="pt-2">
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Optional coupon code"
                aria-label="Coupon code"
              />
            </div>
          </Card>

          {pendingOrder ? (
            <Card className="border-primary/40 space-y-3 p-5">
              <h2 className="text-fg text-base font-bold">
                Complete Online Payment — Order {pendingOrder.orderNo}
              </h2>
              <p className="text-fg-muted text-xs">
                Stock is reserved for 15 minutes. Complete test verification or
                simulate a failure and retry safely using the same idempotency
                key.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy}
                  onClick={() => handleConfirmMockPayment(false)}
                >
                  {busy ? "Verifying..." : "Pay & Verify (Test Mode)"}
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleConfirmMockPayment(true)}
                >
                  Simulate Failure (Test Retry)
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setIdempotencyKey(crypto.randomUUID())}
                >
                  New Session Key
                </Button>
              </div>
            </Card>
          ) : null}

          {error ? (
            <p role="alert" className="text-danger text-xs font-semibold">
              {error}
            </p>
          ) : null}
        </div>

        <Card className="h-fit space-y-4 p-5">
          <h2 className="text-fg text-lg font-bold">Checkout Total</h2>
          <p className="text-fg font-mono text-2xl font-extrabold">
            {formatPaise(initialGrandTotalPaise)}
          </p>
          <p className="text-fg-muted text-xs">
            Final price, GST breakup, and delivery fee are calculated
            authoritatively on the server upon order placement.
          </p>
          {!pendingOrder ? (
            <Button
              size="lg"
              className="w-full"
              disabled={busy || addresses.length === 0}
              onClick={handlePlaceOrder}
            >
              {busy
                ? "Reserving Stock..."
                : paymentMethod === "cod"
                  ? "Place COD Order"
                  : "Place Order & Pay"}
            </Button>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
