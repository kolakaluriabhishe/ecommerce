import { describe, expect, it } from "vitest";
import {
  addressSchema,
  phoneOtpRequestSchema,
  signupSchema,
} from "@/features/auth/schemas";

describe("auth & address schemas", () => {
  it("requires explicit terms acceptance during signup", () => {
    const res = signupSchema.safeParse({
      fullName: "Asha Sharma",
      email: "asha@example.com",
      password: "Password@123",
      acceptTerms: false,
      marketingConsent: false,
    });
    expect(res.success).toBe(false);
  });

  it("validates Indian 6-digit PIN codes and 10-digit mobile numbers", () => {
    const valid = addressSchema.safeParse({
      name: "Asha Sharma",
      phone: "9876543210",
      line1: "12 MG Road",
      city: "Bengaluru",
      stateCode: "KA",
      pincode: "560001",
      type: "home",
      isDefault: true,
    });
    expect(valid.success).toBe(true);

    const badPin = addressSchema.safeParse({
      name: "Asha Sharma",
      phone: "9876543210",
      line1: "12 MG Road",
      city: "Bengaluru",
      stateCode: "KA",
      pincode: "060001",
    });
    expect(badPin.success).toBe(false);
  });

  it("rejects non-Indian phone prefixes", () => {
    expect(
      phoneOtpRequestSchema.safeParse({ phone: "1234567890" }).success,
    ).toBe(false);
    expect(
      phoneOtpRequestSchema.safeParse({ phone: "9876543210" }).success,
    ).toBe(true);
  });
});
