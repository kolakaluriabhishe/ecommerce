import { NextResponse, type NextRequest } from "next/server";
import { getClaimsContext } from "@/lib/auth/guards";
import { buildGstInvoicePdf } from "@/lib/pdf/invoice";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ shipmentId: string }> },
) {
  const ctx = await getClaimsContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { shipmentId } = await params;
  const supabase = await createClient();

  const { data: shipment } = await supabase
    .from("shipments")
    .select("*")
    .eq("id", shipmentId)
    .maybeSingle();

  if (!shipment) {
    return NextResponse.json({ error: "Shipment not found" }, { status: 404 });
  }

  const [{ data: order }, { data: items }, { data: seller }] = await Promise.all([
    supabase.from("orders").select("*").eq("id", shipment.order_id).single(),
    supabase
      .from("order_items")
      .select("*")
      .eq("shipment_id", shipment.id),
    supabase
      .from("seller_public_profiles")
      .select("*")
      .eq("seller_id", shipment.seller_id)
      .maybeSingle(),
  ]);

  if (!order || !items) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const addr = (order.address_snapshot ?? {}) as {
    name?: string;
    line1?: string;
    city?: string;
    state_code?: string;
    pincode?: string;
  };

  const pdfBytes = buildGstInvoicePdf({
    invoiceNo: `INV-${shipment.id.slice(0, 8).toUpperCase()}`,
    orderNo: order.order_no,
    issuedAt: order.placed_at ?? order.created_at,
    sellerName: seller?.display_name ?? "DesiCart Verified Seller",
    sellerGstin: seller?.gstin ?? "Applied",
    buyerName: addr.name ?? "Customer",
    buyerAddressLine: `${addr.line1 ?? ""}, ${addr.city ?? ""}, ${addr.state_code ?? ""} ${addr.pincode ?? ""}`,
    items: items.map((it) => {
      const snap = (it.snapshot ?? {}) as { title?: string; hsn?: string };
      return {
        title: snap.title ?? "Item",
        hsn: snap.hsn ?? "0000",
        qty: it.qty,
        taxablePaise: it.taxable_paise,
        cgstPaise: it.cgst_paise,
        sgstPaise: it.sgst_paise,
        igstPaise: it.igst_paise,
        totalPaise: it.total_paise,
      };
    }),
    grandTotalPaise: items.reduce((s, i) => s + i.total_paise, 0),
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="invoice-${order.order_no}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
