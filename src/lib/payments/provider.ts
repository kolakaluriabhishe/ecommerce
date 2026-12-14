import "server-only";
import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";

export interface CreateGatewayOrderInput {
  orderId: string;
  orderNo: string;
  amountPaise: number;
}

export interface GatewayOrderResult {
  provider: "razorpay" | "mock";
  providerOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: "INR";
}

export interface PaymentProvider {
  readonly name: "razorpay" | "mock";
  createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult>;
  verifyCheckoutSignature(params: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  refundPayment(params: {
    providerPaymentId: string;
    amountPaise: number;
  }): Promise<{ providerRefundId: string; status: "processed" | "pending" }>;
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const MOCK_SECRET = "desicart_mock_payment_secret";

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock" as const;

  async createOrder(
    input: CreateGatewayOrderInput,
  ): Promise<GatewayOrderResult> {
    return {
      provider: "mock",
      providerOrderId: `mock_order_${input.orderNo}`,
      keyId: "mock_key_test",
      amountPaise: input.amountPaise,
      currency: "INR",
    };
  }

  verifyCheckoutSignature(params: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean {
    const expected = crypto
      .createHmac("sha256", MOCK_SECRET)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest("hex");
    return safeEqualHex(expected, params.signature);
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const expected = crypto
      .createHmac("sha256", MOCK_SECRET)
      .update(rawBody)
      .digest("hex");
    return safeEqualHex(expected, signature);
  }

  async refundPayment(params: {
    providerPaymentId: string;
    amountPaise: number;
  }) {
    return {
      providerRefundId: `mock_rfnd_${params.providerPaymentId}_${params.amountPaise}`,
      status: "processed" as const,
    };
  }
}

export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "razorpay" as const;

  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret: string,
  ) {}

  async createOrder(
    input: CreateGatewayOrderInput,
  ): Promise<GatewayOrderResult> {
    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString(
      "base64",
    );
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: "INR",
        receipt: input.orderNo,
        notes: { order_id: input.orderId },
      }),
    });

    if (!res.ok) {
      throw new Error(`Razorpay order creation failed (${res.status})`);
    }
    const data = (await res.json()) as { id: string };
    return {
      provider: "razorpay",
      providerOrderId: data.id,
      keyId: this.keyId,
      amountPaise: input.amountPaise,
      currency: "INR",
    };
  }

  verifyCheckoutSignature(params: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean {
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest("hex");
    return safeEqualHex(expected, params.signature);
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const expected = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(rawBody)
      .digest("hex");
    return safeEqualHex(expected, signature);
  }

  async refundPayment(params: {
    providerPaymentId: string;
    amountPaise: number;
  }) {
    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString(
      "base64",
    );
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${params.providerPaymentId}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount: params.amountPaise }),
      },
    );
    if (!res.ok) {
      throw new Error(`Razorpay refund failed (${res.status})`);
    }
    const data = (await res.json()) as { id: string };
    return { providerRefundId: data.id, status: "processed" as const };
  }
}

export function getPaymentProvider(): PaymentProvider {
  const env = getServerEnv();
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return new RazorpayPaymentProvider(
      env.RAZORPAY_KEY_ID,
      env.RAZORPAY_KEY_SECRET,
      env.RAZORPAY_WEBHOOK_SECRET ?? env.RAZORPAY_KEY_SECRET,
    );
  }
  return new MockPaymentProvider();
}

export function signMockPayment(
  providerOrderId: string,
  providerPaymentId: string,
): string {
  return crypto
    .createHmac("sha256", MOCK_SECRET)
    .update(`${providerOrderId}|${providerPaymentId}`)
    .digest("hex");
}
