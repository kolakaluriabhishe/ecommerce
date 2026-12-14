import { z } from "zod";

export const reviewSellerSchema = z.object({
  sellerId: z.string().uuid(),
  kycStatus: z.enum(["verified", "rejected", "submitted"]),
  status: z.enum(["active", "suspended", "pending"]),
  reason: z.string().trim().max(300).optional(),
});

export const moderateListingSchema = z.object({
  listingId: z.string().uuid(),
  listingStatus: z.enum(["active", "paused", "rejected", "pending_review"]),
  productStatus: z
    .enum(["approved", "rejected", "pending_review", "archived"])
    .optional(),
  reason: z.string().trim().max(300).optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  parentId: z.string().uuid().optional().or(z.literal("")),
});

export const createBrandSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});
