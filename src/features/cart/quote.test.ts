import { describe, expect, it } from "vitest";
import { computeOrderQuote } from "@/features/cart/quote";

describe("authoritative multi-seller order quote engine", () => {
  it("computes exact seller discount, capped coupon split, coins, and CGST/IGST across two sellers", () => {
    const quote = computeOrderQuote({
      buyerStateCode: "KA",
      items: [
        {
          listingId: "l1",
          sellerId: "s1",
          sellerStateCode: "KA",
          qty: 2,
          mrpPaise: 100000n,
          unitPricePaise: 80000n,
          gstRateBps: 1800,
        },
        {
          listingId: "l2",
          sellerId: "s2",
          sellerStateCode: "MH",
          qty: 1,
          mrpPaise: 50000n,
          unitPricePaise: 40000n,
          gstRateBps: 500,
        },
      ],
      coupon: {
        type: "percent_bps",
        value: 1000, // 10%
        minOrderPaise: 100000n,
        maxDiscountPaise: 15000n,
      },
      coinDiscountPaise: 5000n,
      deliveryFeePaise: 0n,
    });

    expect(quote.mrpTotalPaise).toBe(250000n);
    expect(quote.subtotalPaise).toBe(200000n);
    expect(quote.sellerDiscountPaise).toBe(50000n);
    expect(quote.couponDiscountPaise).toBe(15000n);
    expect(quote.coinDiscountPaise).toBe(5000n);
    expect(quote.grandTotalPaise).toBe(180000n);

    // Line 1 (intra-state KA->KA) splits GST into CGST+SGST
    expect(quote.lines[0]?.igstPaise).toBe(0n);
    expect(quote.lines[0]?.cgstPaise).toBeGreaterThan(0n);
    expect(quote.lines[0]?.cgstPaise).toBe(quote.lines[0]?.sgstPaise);

    // Line 2 (inter-state MH->KA) uses IGST only
    expect(quote.lines[1]?.cgstPaise).toBe(0n);
    expect(quote.lines[1]?.sgstPaise).toBe(0n);
    expect(quote.lines[1]?.igstPaise).toBeGreaterThan(0n);

    // Exact sum check for partial refund integrity
    const lineSum = quote.lines.reduce((a, l) => a + l.finalNetPaise, 0n);
    expect(lineSum).toBe(quote.grandTotalPaise);
  });
});
