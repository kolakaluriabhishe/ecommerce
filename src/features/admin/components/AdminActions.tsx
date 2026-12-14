"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/features/auth/actions";
import {
  createBrandAction,
  createCategoryAction,
  moderateListingAction,
  reviewSellerKycAction,
} from "@/features/admin/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function SellerReviewControls({ sellerId }: { sellerId: string }) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(reviewSellerKycAction, null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="sellerId" value={sellerId} />
      <select
        name="kycStatus"
        defaultValue="verified"
        aria-label="KYC Decision"
        className="border-border bg-surface text-fg h-9 rounded-lg border px-2 text-xs"
      >
        <option value="verified">Verify KYC</option>
        <option value="rejected">Reject KYC</option>
      </select>
      <select
        name="status"
        defaultValue="active"
        aria-label="Seller Account Status"
        className="border-border bg-surface text-fg h-9 rounded-lg border px-2 text-xs"
      >
        <option value="active">Activate</option>
        <option value="suspended">Suspend</option>
      </select>
      <Input
        name="reason"
        placeholder="Audit note / reason"
        className="h-9 w-44 text-xs"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving..." : "Apply"}
      </Button>
      {state ? (
        <span
          className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function ListingModerateControls({ listingId }: { listingId: string }) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(moderateListingAction, null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="listingId" value={listingId} />
      <select
        name="listingStatus"
        defaultValue="active"
        aria-label="Listing status"
        className="border-border bg-surface text-fg h-9 rounded-lg border px-2 text-xs"
      >
        <option value="active">Approve Listing</option>
        <option value="rejected">Reject Listing</option>
        <option value="paused">Pause</option>
      </select>
      <select
        name="productStatus"
        defaultValue="approved"
        aria-label="Product status"
        className="border-border bg-surface text-fg h-9 rounded-lg border px-2 text-xs"
      >
        <option value="approved">Approve Product</option>
        <option value="rejected">Reject Product</option>
      </select>
      <Input
        name="reason"
        placeholder="Moderation note"
        className="h-9 w-40 text-xs"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving..." : "Moderate"}
      </Button>
      {state ? (
        <span
          className={`text-xs ${state.ok ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </span>
      ) : null}
    </form>
  );
}

export function CreateCategoryBrandForms() {
  const [catState, catAction, catPending] = useActionState<
    ActionResult | null,
    FormData
  >(createCategoryAction, null);
  const [brandState, brandAction, brandPending] = useActionState<
    ActionResult | null,
    FormData
  >(createBrandAction, null);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">Add Category</h2>
        <form action={catAction} className="space-y-3">
          <Input
            name="name"
            placeholder="Category name (e.g. Electronics)"
            required
          />
          <Input name="slug" placeholder="slug (e.g. electronics)" required />
          <Button type="submit" size="sm" disabled={catPending}>
            {catPending ? "Creating..." : "Create Category"}
          </Button>
          {catState ? (
            <p
              className={`text-xs ${
                catState.ok ? "text-success" : "text-danger"
              }`}
            >
              {catState.message}
            </p>
          ) : null}
        </form>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-fg text-base font-bold">Add Brand</h2>
        <form action={brandAction} className="space-y-3">
          <Input name="name" placeholder="Brand name" required />
          <Input name="slug" placeholder="slug" required />
          <Button type="submit" size="sm" disabled={brandPending}>
            {brandPending ? "Creating..." : "Create Brand"}
          </Button>
          {brandState ? (
            <p
              className={`text-xs ${
                brandState.ok ? "text-success" : "text-danger"
              }`}
            >
              {brandState.message}
            </p>
          ) : null}
        </form>
      </Card>
    </div>
  );
}
