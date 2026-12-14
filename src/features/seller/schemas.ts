import { z } from "zod";
import { INDIAN_STATE_CODES } from "@/features/auth/schemas";

export const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const sellerOnboardingSchema = z.object({
  legalName: z.string().trim().min(2, "Legal entity name is required").max(120),
  displayName: z
    .string()
    .trim()
    .min(2, "Store display name is required")
    .max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug may contain lowercase letters, numbers, and hyphens",
    ),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, "Enter a valid 15-character GSTIN"),
  msmeNo: z.string().trim().max(40).optional().or(z.literal("")),
  panMasked: z.string().trim().min(5, "PAN reference required").max(20),
  supportEmail: z.string().trim().email("Enter a valid support email"),
  supportWebsite: z.string().trim().url().optional().or(z.literal("")),
  accountHolder: z.string().trim().min(2, "Account holder name is required"),
  accountNoMasked: z.string().trim().min(4, "Masked account number required"),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(IFSC_REGEX, "Enter a valid 11-character IFSC code"),
  pickupLabel: z.string().trim().min(2).default("Primary Warehouse"),
  contactName: z.string().trim().min(2),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9][0-9]{9}$/, "Valid 10-digit phone required"),
  line1: z.string().trim().min(3),
  city: z.string().trim().min(2),
  stateCode: z.enum(INDIAN_STATE_CODES),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, "Valid 6-digit PIN required"),
});

export const createListingSchema = z
  .object({
    sellerId: z.string().uuid(),
    existingVariantId: z.string().uuid().optional().or(z.literal("")),
    categoryId: z.string().uuid().optional(),
    brandId: z.string().uuid().optional(),
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(4000).optional(),
    countryOfOrigin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "2-letter country code required")
      .default("IN"),
    importerDetails: z.string().trim().max(400).optional().or(z.literal("")),
    warranty: z.string().trim().max(200).optional().or(z.literal("")),
    variantOptionsJson: z.string().default("{}"),
    sku: z.string().trim().min(2).max(64),
    mrpPaise: z.coerce.number().int().positive(),
    pricePaise: z.coerce.number().int().positive(),
    gstRateBps: z.coerce
      .number()
      .int()
      .refine((v) => [0, 500, 1200, 1800, 2800].includes(v), {
        message: "GST slab must be 0%, 5%, 12%, 18%, or 28%",
      }),
    hsn: z
      .string()
      .trim()
      .min(4, "HSN code must be at least 4 characters")
      .max(12),
    dispatchDays: z.coerce.number().int().min(0).max(30).default(2),
    initialStock: z.coerce.number().int().min(0).max(100000).default(0),
    locationId: z.string().uuid(),
  })
  .refine((d) => d.pricePaise <= d.mrpPaise, {
    message: "Selling price cannot exceed MRP",
    path: ["pricePaise"],
  })
  .refine(
    (d) => d.countryOfOrigin === "IN" || Boolean(d.importerDetails?.trim()),
    {
      message:
        "Importer details are mandatory when country of origin is not IN",
      path: ["importerDetails"],
    },
  );

export const csvListingRowSchema = z
  .object({
    sku: z.string().trim().min(2),
    title: z.string().trim().min(3),
    categorySlug: z.string().trim().min(1),
    brandSlug: z.string().trim().min(1),
    mrpPaise: z.coerce.number().int().positive(),
    pricePaise: z.coerce.number().int().positive(),
    gstRateBps: z.coerce
      .number()
      .int()
      .refine((v) => [0, 500, 1200, 1800, 2800].includes(v)),
    hsn: z.string().trim().min(4),
    countryOfOrigin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/),
    importerDetails: z.string().trim().optional(),
    stock: z.coerce.number().int().min(0),
  })
  .refine((r) => r.pricePaise <= r.mrpPaise, {
    message: "pricePaise must be <= mrpPaise",
  });

export const inventoryAdjustSchema = z.object({
  inventoryId: z.string().uuid(),
  onHand: z.coerce.number().int().min(0).max(1000000),
  lowStockAt: z.coerce.number().int().min(0).max(10000),
  reason: z.string().trim().min(3).max(120),
});

export function parseCsvListings(csvText: string) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return {
      rows: [],
      errors: [
        {
          row: 1,
          message: "CSV must include header row and at least one data row.",
        },
      ],
    };
  }

  const headers = lines[0].split(",").map((h) => h.trim());
  const validRows: z.infer<typeof csvListingRowSchema>[] = [];
  const errors: { row: number; message: string }[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(",").map((c) => c.trim());
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = cells[idx] ?? "";
    });

    const parsed = csvListingRowSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({
        row: i + 1,
        message: parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; "),
      });
    } else {
      validRows.push(parsed.data);
    }
  }

  return { rows: validRows, errors };
}
