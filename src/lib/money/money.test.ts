import { describe, expect, it } from "vitest";
import { sanitizeNextUrl } from "@/lib/auth/redirect";
import {
  allocateDiscountProportionally,
  calculateDiscountPercent,
  formatPaise,
  roundHalfUp,
  splitInclusiveGst,
} from "@/lib/money";

describe("money utilities", () => {
  it("formats Indian currency in en-IN grouping", () => {
    expect(formatPaise(12345600n)).toBe("₹1,23,456.00");
    expect(formatPaise(49900n, { omitZeroDecimals: true })).toBe("₹499");
    expect(formatPaise(49950n, { omitZeroDecimals: true })).toBe("₹499.50");
  });

  it("rounds half-up deterministically", () => {
    expect(roundHalfUp(5n, 2n)).toBe(3n);
    expect(roundHalfUp(4n, 2n)).toBe(2n);
    expect(roundHalfUp(1n, 3n)).toBe(0n);
    expect(roundHalfUp(2n, 3n)).toBe(1n);
  });

  it("splits inclusive GST into CGST+SGST for intra-state orders", () => {
    const res = splitInclusiveGst({
      inclusiveNetPaise: 118000n,
      gstRateBps: 1800,
      sellerStateCode: "KA",
      buyerStateCode: "ka",
    });
    expect(res.isIntraState).toBe(true);
    expect(res.taxablePaise).toBe(100000n);
    expect(res.gstTotalPaise).toBe(18000n);
    expect(res.cgstPaise).toBe(9000n);
    expect(res.sgstPaise).toBe(9000n);
    expect(res.igstPaise).toBe(0n);
  });

  it("splits inclusive GST into IGST for inter-state orders", () => {
    const res = splitInclusiveGst({
      inclusiveNetPaise: 105000n,
      gstRateBps: 500,
      sellerStateCode: "MH",
      buyerStateCode: "DL",
    });
    expect(res.isIntraState).toBe(false);
    expect(res.taxablePaise).toBe(100000n);
    expect(res.gstTotalPaise).toBe(5000n);
    expect(res.cgstPaise).toBe(0n);
    expect(res.sgstPaise).toBe(0n);
    expect(res.igstPaise).toBe(5000n);
  });

  it("allocates order-level discount proportionally without losing a paisa", () => {
    const items = [10000n, 20000n, 30000n];
    const discount = 1001n;
    const parts = allocateDiscountProportionally(items, discount);
    expect(parts.reduce((a, b) => a + b, 0n)).toBe(discount);
    expect(parts).toEqual([167n, 334n, 500n]);
  });

  it("computes discount percentage safely", () => {
    expect(calculateDiscountPercent(100000n, 75000n)).toBe(25);
    expect(calculateDiscountPercent(100000n, 100000n)).toBe(0);
  });
});

describe("sanitizeNextUrl", () => {
  it("allows safe relative paths", () => {
    expect(sanitizeNextUrl("/checkout?step=address")).toBe(
      "/checkout?step=address",
    );
    expect(sanitizeNextUrl("/account/orders")).toBe("/account/orders");
  });

  it("rejects protocol-relative and external redirects", () => {
    expect(sanitizeNextUrl("//evil.example")).toBe("/");
    expect(sanitizeNextUrl("/\\evil.example")).toBe("/");
    expect(sanitizeNextUrl("https://evil.example/phish")).toBe("/");
    expect(sanitizeNextUrl("javascript:alert(1)")).toBe("/");
  });
});
