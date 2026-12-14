"use client";

import { useActionState, useState, useTransition } from "react";
import { Stepper } from "@/components/shared/Stepper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/features/auth/actions";
import { INDIAN_STATE_CODES } from "@/features/auth/schemas";
import {
  adjustInventoryAction,
  bulkUploadListingsAction,
  createListingAction,
  submitSellerOnboardingAction,
} from "@/features/seller/actions";
import type { Tables } from "@/types/database";

const onboardingSteps = [
  { id: "business", label: "Business & Tax" },
  { id: "bank", label: "Bank Payout" },
  { id: "pickup", label: "Pickup Address" },
];

export function OnboardingWizard() {
  const [step, setStep] = useState(0);
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(submitSellerOnboardingAction, null);

  return (
    <Card className="space-y-6 p-6">
      <div className="space-y-2">
        <h1 className="text-fg text-xl font-bold">Seller KYC Onboarding</h1>
        <p className="text-fg-muted text-xs">
          Complete your business GSTIN, bank payout account, and pickup address.
        </p>
      </div>

      <Stepper steps={onboardingSteps} currentStepIndex={step} />

      <form action={action} className="space-y-5">
        <div className={step === 0 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <div className="space-y-1.5">
            <label htmlFor="s-legal" className="text-fg text-xs font-semibold">
              Legal Business Name
            </label>
            <Input id="s-legal" name="legalName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-disp" className="text-fg text-xs font-semibold">
              Store Display Name
            </label>
            <Input id="s-disp" name="displayName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-slug" className="text-fg text-xs font-semibold">
              Store URL Slug
            </label>
            <Input
              id="s-slug"
              name="slug"
              required
              placeholder="kaveri-crafts"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-gstin" className="text-fg text-xs font-semibold">
              15-char GSTIN
            </label>
            <Input
              id="s-gstin"
              name="gstin"
              required
              maxLength={15}
              placeholder="29ABCDE1234F1Z5"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-pan" className="text-fg text-xs font-semibold">
              PAN (masked e.g. ABCDE****F)
            </label>
            <Input id="s-pan" name="panMasked" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-msme" className="text-fg text-xs font-semibold">
              MSME Udyam No (optional)
            </label>
            <Input id="s-msme" name="msmeNo" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-email" className="text-fg text-xs font-semibold">
              Customer Support Email
            </label>
            <Input id="s-email" name="supportEmail" type="email" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-web" className="text-fg text-xs font-semibold">
              Support Website (optional)
            </label>
            <Input id="s-web" name="supportWebsite" type="url" />
          </div>
        </div>

        <div className={step === 1 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="s-holder" className="text-fg text-xs font-semibold">
              Bank Account Holder Name
            </label>
            <Input id="s-holder" name="accountHolder" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-acc" className="text-fg text-xs font-semibold">
              Masked Account Number (e.g. XXXX5678)
            </label>
            <Input id="s-acc" name="accountNoMasked" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-ifsc" className="text-fg text-xs font-semibold">
              IFSC Code
            </label>
            <Input
              id="s-ifsc"
              name="ifsc"
              maxLength={11}
              required
              placeholder="HDFC0001234"
            />
          </div>
        </div>

        <div className={step === 2 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <div className="space-y-1.5">
            <label htmlFor="s-plabel" className="text-fg text-xs font-semibold">
              Warehouse Label
            </label>
            <Input
              id="s-plabel"
              name="pickupLabel"
              defaultValue="Primary Warehouse"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-cname" className="text-fg text-xs font-semibold">
              Pickup Contact Name
            </label>
            <Input id="s-cname" name="contactName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-phone" className="text-fg text-xs font-semibold">
              10-digit Mobile
            </label>
            <Input
              id="s-phone"
              name="phone"
              maxLength={10}
              inputMode="numeric"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-line1" className="text-fg text-xs font-semibold">
              Street Address
            </label>
            <Input id="s-line1" name="line1" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-city" className="text-fg text-xs font-semibold">
              City
            </label>
            <Input id="s-city" name="city" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="s-state"
                className="text-fg text-xs font-semibold"
              >
                State
              </label>
              <select
                id="s-state"
                name="stateCode"
                defaultValue="KA"
                className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
              >
                {INDIAN_STATE_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="s-pin" className="text-fg text-xs font-semibold">
                PIN Code
              </label>
              <Input
                id="s-pin"
                name="pincode"
                maxLength={6}
                inputMode="numeric"
                required
              />
            </div>
          </div>
        </div>

        {state ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              state.ok ? "text-success" : "text-danger"
            }`}
          >
            {state.message}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            Back
          </Button>
          {step < 2 ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)}>
              Continue
            </Button>
          ) : (
            <Button type="submit" disabled={pending}>
              {pending ? "Submitting KYC..." : "Submit Seller KYC"}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

export function NewListingForm({
  sellerId,
  categories,
  brands,
  locations,
}: {
  sellerId: string;
  categories: Tables<"categories">[];
  brands: Tables<"brands">[];
  locations: Tables<"pickup_locations">[];
}) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(createListingAction, null);

  return (
    <Card className="space-y-5 p-6">
      <h1 className="text-fg text-xl font-bold">Create Product Listing</h1>
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="sellerId" value={sellerId} />
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="l-title" className="text-fg text-xs font-semibold">
            Product Title
          </label>
          <Input id="l-title" name="title" required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-cat" className="text-fg text-xs font-semibold">
            Category
          </label>
          <select
            id="l-cat"
            name="categoryId"
            required
            className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-brand" className="text-fg text-xs font-semibold">
            Brand
          </label>
          <select
            id="l-brand"
            name="brandId"
            required
            className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
          >
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-sku" className="text-fg text-xs font-semibold">
            Seller SKU
          </label>
          <Input id="l-sku" name="sku" required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-hsn" className="text-fg text-xs font-semibold">
            HSN Code
          </label>
          <Input id="l-hsn" name="hsn" required placeholder="62052000" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-mrp" className="text-fg text-xs font-semibold">
            MRP (in paise, e.g. 199900 = ₹1,999)
          </label>
          <Input id="l-mrp" name="mrpPaise" type="number" min={100} required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-price" className="text-fg text-xs font-semibold">
            Selling Price (in paise, GST-inclusive)
          </label>
          <Input
            id="l-price"
            name="pricePaise"
            type="number"
            min={100}
            required
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-gst" className="text-fg text-xs font-semibold">
            GST Slab
          </label>
          <select
            id="l-gst"
            name="gstRateBps"
            defaultValue="1800"
            className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="0">0% Exempt</option>
            <option value="500">5% GST</option>
            <option value="1200">12% GST</option>
            <option value="1800">18% GST</option>
            <option value="2800">28% GST</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-origin" className="text-fg text-xs font-semibold">
            Country of Origin (ISO 2-letter)
          </label>
          <Input
            id="l-origin"
            name="countryOfOrigin"
            defaultValue="IN"
            maxLength={2}
            required
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-imp" className="text-fg text-xs font-semibold">
            Importer Details (required if non-IN)
          </label>
          <Input id="l-imp" name="importerDetails" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-loc" className="text-fg text-xs font-semibold">
            Pickup Warehouse
          </label>
          <select
            id="l-loc"
            name="locationId"
            required
            className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.label} ({loc.pincode})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-stock" className="text-fg text-xs font-semibold">
            Initial Stock Units
          </label>
          <Input
            id="l-stock"
            name="initialStock"
            type="number"
            min={0}
            defaultValue={10}
            required
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="l-desc" className="text-fg text-xs font-semibold">
            Description
          </label>
          <textarea
            id="l-desc"
            name="description"
            rows={3}
            className="border-border bg-surface text-fg w-full rounded-lg border p-3 text-sm"
          />
        </div>

        {state ? (
          <p
            role="status"
            className={`text-xs font-medium sm:col-span-2 ${
              state.ok ? "text-success" : "text-danger"
            }`}
          >
            {state.message}
          </p>
        ) : null}

        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Submitting..." : "Submit Listing for Approval"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function BulkCsvForm({
  sellerId,
  locationId,
}: {
  sellerId: string;
  locationId: string;
}) {
  const [csv, setCsv] = useState(
    "sku,title,categorySlug,brandSlug,mrpPaise,pricePaise,gstRateBps,hsn,countryOfOrigin,importerDetails,stock\n",
  );
  const [report, setReport] = useState<{
    createdCount: number;
    errors: { row: number; message: string }[];
  } | null>(null);
  const [busy, startUpload] = useTransition();

  return (
    <Card className="space-y-4 p-6">
      <h1 className="text-fg text-xl font-bold">Bulk CSV Listing Upload</h1>
      <p className="text-fg-muted text-xs">
        Paste or edit CSV rows below. Each row is validated with Zod and any
        rejected rows are reported with exact line numbers.
      </p>
      <textarea
        rows={8}
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        aria-label="Bulk listings CSV content"
        className="border-border bg-surface text-fg w-full rounded-lg border p-3 font-mono text-xs"
      />
      <Button
        disabled={busy}
        onClick={() =>
          startUpload(async () => {
            const res = await bulkUploadListingsAction(
              sellerId,
              locationId,
              csv,
            );
            setReport(res);
          })
        }
      >
        {busy ? "Processing CSV..." : "Validate & Upload"}
      </Button>

      {report ? (
        <div className="space-y-2 text-xs">
          <Badge variant="success">
            Created {report.createdCount} listing(s)
          </Badge>
          {report.errors.length > 0 ? (
            <ul className="border-danger/30 bg-danger/10 text-danger space-y-1 rounded-lg border p-3">
              {report.errors.map((err, idx) => (
                <li key={`${err.row}-${idx}`}>
                  Row {err.row}: {err.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

export function InventoryAdjustRow({
  inventoryId,
  sku,
  onHand,
  reserved,
  lowStockAt,
}: {
  inventoryId: string;
  sku: string;
  onHand: number;
  reserved: number;
  lowStockAt: number;
}) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(adjustInventoryAction, null);

  return (
    <form
      action={action}
      className="border-border bg-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
    >
      <input type="hidden" name="inventoryId" value={inventoryId} />
      <input type="hidden" name="reason" value="seller_manual_adjustment" />
      <div className="space-y-0.5">
        <p className="text-fg font-mono text-sm font-bold">{sku}</p>
        <p className="text-fg-muted text-xs">Reserved: {reserved}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-fg text-xs font-semibold">
          On Hand
          <Input
            name="onHand"
            type="number"
            defaultValue={onHand}
            min={reserved}
            className="mt-1 w-24"
          />
        </label>
        <label className="text-fg text-xs font-semibold">
          Low Stock Alert
          <Input
            name="lowStockAt"
            type="number"
            defaultValue={lowStockAt}
            min={0}
            className="mt-1 w-24"
          />
        </label>
        <Button type="submit" size="sm" disabled={pending} className="mt-5">
          {pending ? "Saving..." : "Update"}
        </Button>
      </div>
      {state ? (
        <p
          className={`w-full text-xs ${
            state.ok ? "text-success" : "text-danger"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
