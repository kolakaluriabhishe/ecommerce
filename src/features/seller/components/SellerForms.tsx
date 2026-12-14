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
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    submitSellerOnboardingAction,
    null,
  );

  return (
    <Card className="space-y-6 p-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-fg">Seller KYC Onboarding</h1>
        <p className="text-xs text-fg-muted">
          Complete your business GSTIN, bank payout account, and pickup address.
        </p>
      </div>

      <Stepper steps={onboardingSteps} currentStepIndex={step} />

      <form action={action} className="space-y-5">
        <div className={step === 0 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <div className="space-y-1.5">
            <label htmlFor="s-legal" className="text-xs font-semibold text-fg">
              Legal Business Name
            </label>
            <Input id="s-legal" name="legalName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-disp" className="text-xs font-semibold text-fg">
              Store Display Name
            </label>
            <Input id="s-disp" name="displayName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-slug" className="text-xs font-semibold text-fg">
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
            <label htmlFor="s-gstin" className="text-xs font-semibold text-fg">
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
            <label htmlFor="s-pan" className="text-xs font-semibold text-fg">
              PAN (masked e.g. ABCDE****F)
            </label>
            <Input id="s-pan" name="panMasked" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-msme" className="text-xs font-semibold text-fg">
              MSME Udyam No (optional)
            </label>
            <Input id="s-msme" name="msmeNo" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-email" className="text-xs font-semibold text-fg">
              Customer Support Email
            </label>
            <Input id="s-email" name="supportEmail" type="email" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-web" className="text-xs font-semibold text-fg">
              Support Website (optional)
            </label>
            <Input id="s-web" name="supportWebsite" type="url" />
          </div>
        </div>

        <div className={step === 1 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="s-holder" className="text-xs font-semibold text-fg">
              Bank Account Holder Name
            </label>
            <Input id="s-holder" name="accountHolder" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-acc" className="text-xs font-semibold text-fg">
              Masked Account Number (e.g. XXXX5678)
            </label>
            <Input id="s-acc" name="accountNoMasked" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-ifsc" className="text-xs font-semibold text-fg">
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
            <label htmlFor="s-plabel" className="text-xs font-semibold text-fg">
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
            <label htmlFor="s-cname" className="text-xs font-semibold text-fg">
              Pickup Contact Name
            </label>
            <Input id="s-cname" name="contactName" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-phone" className="text-xs font-semibold text-fg">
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
            <label htmlFor="s-line1" className="text-xs font-semibold text-fg">
              Street Address
            </label>
            <Input id="s-line1" name="line1" required />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-city" className="text-xs font-semibold text-fg">
              City
            </label>
            <Input id="s-city" name="city" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="s-state" className="text-xs font-semibold text-fg">
                State
              </label>
              <select
                id="s-state"
                name="stateCode"
                defaultValue="KA"
                className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
              >
                {INDIAN_STATE_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="s-pin" className="text-xs font-semibold text-fg">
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
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    createListingAction,
    null,
  );

  return (
    <Card className="space-y-5 p-6">
      <h1 className="text-xl font-bold text-fg">Create Product Listing</h1>
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="sellerId" value={sellerId} />
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="l-title" className="text-xs font-semibold text-fg">
            Product Title
          </label>
          <Input id="l-title" name="title" required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-cat" className="text-xs font-semibold text-fg">
            Category
          </label>
          <select
            id="l-cat"
            name="categoryId"
            required
            className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-brand" className="text-xs font-semibold text-fg">
            Brand
          </label>
          <select
            id="l-brand"
            name="brandId"
            required
            className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
          >
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-sku" className="text-xs font-semibold text-fg">
            Seller SKU
          </label>
          <Input id="l-sku" name="sku" required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-hsn" className="text-xs font-semibold text-fg">
            HSN Code
          </label>
          <Input id="l-hsn" name="hsn" required placeholder="62052000" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-mrp" className="text-xs font-semibold text-fg">
            MRP (in paise, e.g. 199900 = ₹1,999)
          </label>
          <Input id="l-mrp" name="mrpPaise" type="number" min={100} required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-price" className="text-xs font-semibold text-fg">
            Selling Price (in paise, GST-inclusive)
          </label>
          <Input id="l-price" name="pricePaise" type="number" min={100} required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-gst" className="text-xs font-semibold text-fg">
            GST Slab
          </label>
          <select
            id="l-gst"
            name="gstRateBps"
            defaultValue="1800"
            className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
          >
            <option value="0">0% Exempt</option>
            <option value="500">5% GST</option>
            <option value="1200">12% GST</option>
            <option value="1800">18% GST</option>
            <option value="2800">28% GST</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-origin" className="text-xs font-semibold text-fg">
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
          <label htmlFor="l-imp" className="text-xs font-semibold text-fg">
            Importer Details (required if non-IN)
          </label>
          <Input id="l-imp" name="importerDetails" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-loc" className="text-xs font-semibold text-fg">
            Pickup Warehouse
          </label>
          <select
            id="l-loc"
            name="locationId"
            required
            className="flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.label} ({loc.pincode})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="l-stock" className="text-xs font-semibold text-fg">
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
          <label htmlFor="l-desc" className="text-xs font-semibold text-fg">
            Description
          </label>
          <textarea
            id="l-desc"
            name="description"
            rows={3}
            className="w-full rounded-lg border border-border bg-surface p-3 text-sm text-fg"
          />
        </div>

        {state ? (
          <p
            role="status"
            className={`sm:col-span-2 text-xs font-medium ${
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
      <h1 className="text-xl font-bold text-fg">Bulk CSV Listing Upload</h1>
      <p className="text-xs text-fg-muted">
        Paste or edit CSV rows below. Each row is validated with Zod and any
        rejected rows are reported with exact line numbers.
      </p>
      <textarea
        rows={8}
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        aria-label="Bulk listings CSV content"
        className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-xs text-fg"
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
            <ul className="space-y-1 rounded-lg border border-danger/30 bg-danger/10 p-3 text-danger">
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
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    adjustInventoryAction,
    null,
  );

  return (
    <form
      action={action}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <input type="hidden" name="inventoryId" value={inventoryId} />
      <input type="hidden" name="reason" value="seller_manual_adjustment" />
      <div className="space-y-0.5">
        <p className="font-mono text-sm font-bold text-fg">{sku}</p>
        <p className="text-xs text-fg-muted">Reserved: {reserved}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-semibold text-fg">
          On Hand
          <Input
            name="onHand"
            type="number"
            defaultValue={onHand}
            min={reserved}
            className="mt-1 w-24"
          />
        </label>
        <label className="text-xs font-semibold text-fg">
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
