import { describe, expect, it } from "vitest";
import { buildGstInvoicePdf } from "@/lib/pdf/invoice";

describe("GST Invoice PDF generator", () => {
  it("generates a valid PDF with seller name in the same 16pt font size as DesiCart", () => {
    const bytes = buildGstInvoicePdf({
      invoiceNo: "INV-TEST001",
      orderNo: "DC-20261214-ABC123",
      issuedAt: "2026-12-14T12:00:00Z",
      sellerName: "Kaveri Crafts Pvt Ltd",
      sellerGstin: "29ABCDE1234F1Z5",
      buyerName: "Asha Sharma",
      buyerAddressLine: "12 MG Road, Bengaluru, KA 560001",
      items: [
        {
          title: "Handloom Cotton Kurta",
          hsn: "62052000",
          qty: 1,
          taxablePaise: 100000,
          cgstPaise: 2500,
          sgstPaise: 2500,
          igstPaise: 0,
          totalPaise: 105000,
        },
      ],
      grandTotalPaise: 105000,
    });

    const text = Buffer.from(bytes).toString("utf8");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/F1 16 Tf 50 770 Td (DesiCart Tax Invoice) Tj");
    expect(text).toContain(
      "/F1 16 Tf 0 -22 Td (Sold by: Kaveri Crafts Pvt Ltd) Tj",
    );
    expect(text).toContain("%%EOF");
  });
});
