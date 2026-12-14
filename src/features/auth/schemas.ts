import { z } from "zod";

export const INDIAN_STATE_CODES = [
  "AN",
  "AP",
  "AR",
  "AS",
  "BR",
  "CH",
  "CG",
  "DD",
  "DL",
  "GA",
  "GJ",
  "HP",
  "HR",
  "JH",
  "JK",
  "KA",
  "KL",
  "LA",
  "LD",
  "MH",
  "ML",
  "MN",
  "MP",
  "MZ",
  "NL",
  "OD",
  "PB",
  "PY",
  "RJ",
  "SK",
  "TN",
  "TR",
  "TS",
  "UK",
  "UP",
  "WB",
] as const;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  next: z.string().optional(),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  acceptTerms: z.literal(true, {
    error: "You must accept the Terms and Privacy Policy",
  }),
  marketingConsent: z.boolean().default(false),
  next: z.string().optional(),
});

export const magicLinkSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  next: z.string().optional(),
});

export const phoneOtpRequestSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"),
});

export const phoneOtpVerifySchema = phoneOtpRequestSchema.extend({
  token: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "Enter the 6-digit OTP"),
  next: z.string().optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number")
    .optional()
    .or(z.literal("")),
  locale: z.enum(["en-IN", "hi-IN", "te-IN"]).default("en-IN"),
});

export const addressSchema = z.object({
  name: z.string().trim().min(2, "Recipient name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number"),
  line1: z.string().trim().min(3, "Address line 1 is required").max(150),
  line2: z.string().trim().max(150).optional().or(z.literal("")),
  landmark: z.string().trim().max(100).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  stateCode: z.enum(INDIAN_STATE_CODES, {
    error: "Select a valid Indian state/UT",
  }),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit PIN code"),
  type: z.enum(["home", "work", "other"]).default("home"),
  isDefault: z.boolean().default(false),
});

export const dataRequestSchema = z.object({
  type: z.enum(["access", "correction", "deletion"]),
  notes: z.string().trim().max(500).optional(),
});
