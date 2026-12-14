import { describe, expect, it } from "vitest";
import {
  createListingSchema,
  parseCsvListings,
  sellerOnboardingSchema,
} from "@/features/seller/schemas";

describe("seller & listing schemas", () => {
  it("validates GSTIN and IFSC formats", () => {
    const res = sellerOnboardingSchema.safeParse({
      legalName: "Kaveri Crafts Pvt Ltd",
      displayName: "Kaveri Crafts",
      slug: "kaveri-crafts",
      gstin: "29ABCDE1234F1Z5",
      panMasked: "ABCDE****F",
      supportEmail: "care@kavericrafts.in",
      accountHolder: "Kaveri Crafts Pvt Ltd",
      accountNoMasked: "XXXX1234",
      ifsc: "HDFC0001234",
      contactName: "Meera Nair",
      phone: "9876543210",
      line1: "45 Indiranagar",
      city: "Bengaluru",
      stateCode: "KA",
      pincode: "560038",
    });
    expect(res.success).toBe(true);
  });

  it("enforces price <= MRP and importer details for non-IN products", () => {
    const importedNoDetails = createListingSchema.safeParse({
      sellerId: "11111111-1111-1111-1111-111111111111",
      sku: "SKU-1",
      mrpPaise: 20000,
      pricePaise: 15000,
      gstRateBps: 1800,
      hsn: "85183000",
      countryOfOrigin: "JP",
      locationId: "22222222-2222-2222-2222-222222222222",
    });
    expect(importedNoDetails.success).toBe(false);
  });

  it("reports row-level CSV validation errors cleanly", () => {
    const csv = [
      "sku,title,categorySlug,brandSlug,mrpPaise,pricePaise,gstRateBps,hsn,countryOfOrigin,importerDetails,stock",
      "SKU1,Cotton Kurta,fashion,desivibe,199900,149900,500,6205,IN,,25",
      "SKU2,Bad Price Item,fashion,desivibe,10000,15000,500,6205,IN,,5",
    ].join("\n");

    const result = parseCsvListings(csv);
    expect(result.rows).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.row).toBe(3);
  });
});
