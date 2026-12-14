import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  MockPaymentProvider,
  signMockPayment,
} from "@/lib/payments/provider";

describe("PaymentProvider HMAC verification", () => {
  it("verifies valid mock checkout signatures and rejects tampered signatures", () => {
    const provider = new MockPaymentProvider();
    const sig = signMockPayment("mock_order_1", "mock_pay_1");
    expect(
      provider.verifyCheckoutSignature({
        providerOrderId: "mock_order_1",
        providerPaymentId: "mock_pay_1",
        signature: sig,
      }),
    ).toBe(true);

    expect(
      provider.verifyCheckoutSignature({
        providerOrderId: "mock_order_1",
        providerPaymentId: "mock_pay_1",
        signature: "0".repeat(64),
      }),
    ).toBe(false);
  });

  it("verifies raw-body webhook HMAC signatures", () => {
    const provider = new MockPaymentProvider();
    const rawBody = JSON.stringify({ event: "payment.captured", id: "evt_1" });
    const sig = crypto
      .createHmac("sha256", "desicart_mock_payment_secret")
      .update(rawBody)
      .digest("hex");

    expect(provider.verifyWebhookSignature(rawBody, sig)).toBe(true);
    expect(provider.verifyWebhookSignature(rawBody + " ", sig)).toBe(false);
  });
});
