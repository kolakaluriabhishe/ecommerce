import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const token = request.headers.get("x-courier-token") ?? "";

  if (env.SHIPROCKET_WEBHOOK_TOKEN && token !== env.SHIPROCKET_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    shipmentId?: string;
    awb?: string;
    status?: string;
  } | null;

  if (!body?.shipmentId || !body?.status) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: shipment } = await admin
    .from("shipments")
    .select("id, order_id, status")
    .eq("id", body.shipmentId)
    .maybeSingle();

  if (!shipment) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 });
  }

  await admin.from("order_events").insert({
    order_id: shipment.order_id,
    shipment_id: shipment.id,
    from_status: shipment.status,
    to_status: body.status,
    actor_role: "courier_webhook",
    metadata: { awb: body.awb ?? null },
  });

  return NextResponse.json({ received: true });
}
