import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { getPaymentProvider } from "@/lib/payments/provider";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const provider = getPaymentProvider();

  if (!provider.verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let parsed: {
    event?: string;
    id?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
        };
      };
    };
  };

  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const paymentEntity = parsed.payload?.payment?.entity;
  if (
    parsed.event !== "payment.captured" ||
    !paymentEntity?.id ||
    !paymentEntity?.order_id
  ) {
    return NextResponse.json({ received: true });
  }

  const eventId =
    parsed.id ?? `evt_${paymentEntity.order_id}_${paymentEntity.id}`;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("confirm_payment", {
    p_provider: provider.name,
    p_provider_order_id: paymentEntity.order_id,
    p_provider_payment_id: paymentEntity.id,
    p_provider_event_id: eventId,
    p_amount_paise: paymentEntity.amount ?? 0,
    p_payload: parsed as unknown as Json,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const result = data as { status?: string } | null;
  if (result?.status === "refund_required") {
    await provider.refundPayment({
      providerPaymentId: paymentEntity.id,
      amountPaise: paymentEntity.amount ?? 0,
    });
  }

  revalidateTag("catalog:home", "max");
  return NextResponse.json({ received: true, result });
}
