"use client";

import { KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  deleteAddressAction,
  saveAddressAction,
  signOutAllDevicesAction,
  submitDataRequestAction,
  updateConsentAction,
  updatePasswordAction,
  updateProfileAction,
  type ActionResult,
} from "@/features/auth/actions";
import { INDIAN_STATE_CODES } from "@/features/auth/schemas";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/types/database";

export function ProfileForm({
  email,
  profile,
  roles,
}: {
  email: string | null;
  profile: Tables<"profiles"> | null;
  roles: string[];
}) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(updateProfileAction, null);

  return (
    <Card className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-fg text-xl font-bold">Profile Information</h1>
          <p className="text-fg-muted text-xs">
            {email ?? "Authenticated User"}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {roles.map((role) => (
            <Badge key={role} variant="primary">
              {role}
            </Badge>
          ))}
        </div>
      </div>

      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="prof-name" className="text-fg text-xs font-semibold">
            Full name
          </label>
          <Input
            id="prof-name"
            name="fullName"
            defaultValue={profile?.full_name ?? ""}
            required
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="prof-phone" className="text-fg text-xs font-semibold">
            Mobile number (10 digits)
          </label>
          <Input
            id="prof-phone"
            name="phone"
            inputMode="numeric"
            maxLength={10}
            defaultValue={profile?.phone ?? ""}
            placeholder="9876543210"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="prof-locale"
            className="text-fg text-xs font-semibold"
          >
            Preferred Language
          </label>
          <select
            id="prof-locale"
            name="locale"
            defaultValue={profile?.locale ?? "en-IN"}
            className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">हिन्दी (Hindi)</option>
            <option value="te-IN">తెలుగు (Telugu)</option>
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save Profile"}
          </Button>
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
      </form>
    </Card>
  );
}

export function AddressBook({
  addresses,
}: {
  addresses: Tables<"addresses">[];
}) {
  const [state, action, pending] = useActionState<
    ActionResult | null,
    FormData
  >(saveAddressAction, null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <h1 className="text-fg text-xl font-bold">Saved Addresses</h1>
        {addresses.length === 0 ? (
          <p className="text-fg-muted text-sm">
            No saved delivery addresses yet. Add your first Indian address
            below.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {addresses.map((addr) => (
              <Card
                key={addr.id}
                className="flex flex-col justify-between gap-3 p-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-fg text-sm font-bold">
                      {addr.name}
                    </span>
                    <div className="flex gap-1">
                      <Badge>{addr.type}</Badge>
                      {addr.is_default ? (
                        <Badge variant="success">Default</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-fg-muted">{addr.line1}</p>
                  {addr.line2 ? (
                    <p className="text-fg-muted">{addr.line2}</p>
                  ) : null}
                  <p className="text-fg">
                    {addr.city}, {addr.state_code} —{" "}
                    <span className="font-mono font-semibold">
                      {addr.pincode}
                    </span>
                  </p>
                  <p className="text-fg-muted">Phone: +91 {addr.phone}</p>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteId(addr.id)}
                    aria-label={`Delete address for ${addr.name}`}
                  >
                    <Trash2 className="text-danger h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-fg text-lg font-bold">Add Delivery Address</h2>
        <form action={action} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="addr-name"
              className="text-fg text-xs font-semibold"
            >
              Recipient name
            </label>
            <Input id="addr-name" name="name" required />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="addr-phone"
              className="text-fg text-xs font-semibold"
            >
              10-digit mobile
            </label>
            <Input
              id="addr-phone"
              name="phone"
              inputMode="numeric"
              maxLength={10}
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="addr-line1"
              className="text-fg text-xs font-semibold"
            >
              House / Flat / Street
            </label>
            <Input id="addr-line1" name="line1" required />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="addr-line2"
              className="text-fg text-xs font-semibold"
            >
              Area / Locality (optional)
            </label>
            <Input id="addr-line2" name="line2" />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="addr-landmark"
              className="text-fg text-xs font-semibold"
            >
              Landmark (optional)
            </label>
            <Input id="addr-landmark" name="landmark" />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="addr-city"
              className="text-fg text-xs font-semibold"
            >
              City
            </label>
            <Input id="addr-city" name="city" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="addr-state"
                className="text-fg text-xs font-semibold"
              >
                State/UT
              </label>
              <select
                id="addr-state"
                name="stateCode"
                defaultValue="KA"
                className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
              >
                {INDIAN_STATE_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="addr-pin"
                className="text-fg text-xs font-semibold"
              >
                PIN code
              </label>
              <Input
                id="addr-pin"
                name="pincode"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="560001"
              />
            </div>
          </div>
          <div className="flex items-center gap-4 sm:col-span-2">
            <label className="text-fg flex min-h-7 cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                name="isDefault"
                className="accent-primary h-4 w-4"
              />
              Set as default address
            </label>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Address"}
            </Button>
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
        </form>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete address?"
        description="This address will be removed from your saved delivery options."
        confirmLabel="Delete"
        destructive
        loading={isDeleting}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (!deleteId) return;
          startDelete(async () => {
            await deleteAddressAction(deleteId);
            setDeleteId(null);
          });
        }}
      />
    </div>
  );
}

export function SecurityControls({
  aal,
  verifiedTotpCount,
}: {
  aal: "aal1" | "aal2" | null;
  verifiedTotpCount: number;
}) {
  const [pwState, pwAction, pwPending] = useActionState<
    ActionResult | null,
    FormData
  >(updatePasswordAction, null);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    uri: string;
    secret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [mfaMessage, setMfaMessage] = useState<ActionResult | null>(null);
  const [mfaBusy, setMfaBusy] = useState(false);

  async function startEnrollTotp() {
    setMfaBusy(true);
    setMfaMessage(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "DesiCart Authenticator",
    });
    setMfaBusy(false);
    if (error || !data) {
      setMfaMessage({
        ok: false,
        message: error?.message ?? "Unable to start MFA enrollment.",
      });
      return;
    }
    setEnrollData({
      factorId: data.id,
      uri: data.totp.uri,
      secret: data.totp.secret,
    });
  }

  async function verifyEnrollTotp() {
    if (!enrollData || !/^[0-9]{6}$/.test(totpCode.trim())) {
      setMfaMessage({ ok: false, message: "Enter a 6-digit TOTP code." });
      return;
    }
    setMfaBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollData.factorId,
      code: totpCode.trim(),
    });
    setMfaBusy(false);
    if (error) {
      setMfaMessage({ ok: false, message: error.message });
      return;
    }
    setEnrollData(null);
    setTotpCode("");
    setMfaMessage({
      ok: true,
      message: "TOTP Two-Factor Authentication is now active (aal2).",
    });
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-primary h-5 w-5" aria-hidden="true" />
            <h1 className="text-fg text-xl font-bold">
              Two-Factor Authentication (TOTP)
            </h1>
          </div>
          <Badge variant={aal === "aal2" ? "success" : "warning"}>
            Session: {aal ?? "aal1"} | TOTP Factors: {verifiedTotpCount}
          </Badge>
        </div>
        <p className="text-fg-muted text-xs">
          TOTP MFA is mandatory for all admin roles and recommended for sellers.
        </p>

        {enrollData ? (
          <div className="border-border bg-surface-muted/50 space-y-3 rounded-xl border p-4 text-xs">
            <p className="text-fg font-semibold">
              Add this secret key to Google Authenticator / 1Password / Authy:
            </p>
            <code className="bg-surface block rounded p-2 font-mono text-xs break-all">
              {enrollData.secret}
            </code>
            <p className="text-fg-muted break-all">URI: {enrollData.uri}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="6-digit code"
                maxLength={6}
                inputMode="numeric"
                className="max-w-40"
              />
              <Button onClick={verifyEnrollTotp} disabled={mfaBusy}>
                Verify &amp; Activate
              </Button>
            </div>
          </div>
        ) : (
          <Button
            onClick={startEnrollTotp}
            disabled={mfaBusy}
            variant="outline"
          >
            {mfaBusy ? "Starting..." : "Enroll New Authenticator App"}
          </Button>
        )}

        {mfaMessage ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              mfaMessage.ok ? "text-success" : "text-danger"
            }`}
          >
            {mfaMessage.message}
          </p>
        ) : null}
      </Card>

      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="text-primary h-5 w-5" aria-hidden="true" />
          <h2 className="text-fg text-lg font-bold">Change Password</h2>
        </div>
        <form action={pwAction} className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm space-y-1.5">
            <label htmlFor="sec-pw" className="text-fg text-xs font-semibold">
              New password
            </label>
            <Input
              id="sec-pw"
              name="password"
              type="password"
              minLength={8}
              required
            />
          </div>
          <Button type="submit" disabled={pwPending}>
            {pwPending ? "Updating..." : "Update Password"}
          </Button>
        </form>
        {pwState ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              pwState.ok ? "text-success" : "text-danger"
            }`}
          >
            {pwState.message}
          </p>
        ) : null}
      </Card>

      <Card className="border-danger/30 flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="space-y-1">
          <div className="text-danger flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <h2 className="text-sm font-bold">Sign Out All Devices</h2>
          </div>
          <p className="text-fg-muted text-xs">
            Revokes all active sessions across browsers and mobile devices.
          </p>
        </div>
        <form action={signOutAllDevicesAction}>
          <Button type="submit" variant="danger">
            Sign Out Everywhere
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function PrivacyControls({
  consents,
  requests,
}: {
  consents: Tables<"consents">[];
  requests: Tables<"data_requests">[];
}) {
  const [reqState, reqAction, reqPending] = useActionState<
    ActionResult | null,
    FormData
  >(submitDataRequestAction, null);
  const [isToggling, startToggle] = useTransition();

  const consentMap = new Map(consents.map((c) => [c.purpose, c.granted]));
  const configurablePurposes: Array<{
    purpose:
      | "marketing_email"
      | "marketing_sms"
      | "abandoned_cart"
      | "own_brand_promo";
    label: string;
    description: string;
  }> = [
    {
      purpose: "marketing_email",
      label: "Promotional Emails",
      description: "Sale alerts and seasonal offers via email.",
    },
    {
      purpose: "marketing_sms",
      label: "Promotional SMS",
      description:
        "Transactional order SMS always stays active; this controls promo SMS only.",
    },
    {
      purpose: "abandoned_cart",
      label: "Cart Reminders",
      description: "Remind you about saved items in your cart.",
    },
    {
      purpose: "own_brand_promo",
      label: "Associated Seller & Own-Brand Promotions",
      description:
        "Express consent before using your shopping activity to promote associated brands (India compliance).",
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <h1 className="text-fg text-xl font-bold">
          Privacy &amp; Data Consents (DPDP Act)
        </h1>
        <div className="divide-border divide-y">
          {configurablePurposes.map((item) => {
            const granted = consentMap.get(item.purpose) ?? false;
            return (
              <div
                key={item.purpose}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="space-y-0.5">
                  <p className="text-fg text-sm font-semibold">{item.label}</p>
                  <p className="text-fg-muted text-xs">{item.description}</p>
                </div>
                <Button
                  size="sm"
                  variant={granted ? "primary" : "outline"}
                  disabled={isToggling}
                  onClick={() =>
                    startToggle(async () => {
                      await updateConsentAction(item.purpose, !granted);
                    })
                  }
                >
                  {granted ? "Granted" : "Opted Out"}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-fg text-lg font-bold">
          Access, Correction &amp; Account Deletion Requests
        </h2>
        <form action={reqAction} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="dr-type"
                className="text-fg text-xs font-semibold"
              >
                Request type
              </label>
              <select
                id="dr-type"
                name="type"
                className="border-border bg-surface text-fg flex h-10 w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="access">Export / Access My Data</option>
                <option value="correction">Correct Personal Data</option>
                <option value="deletion">
                  Delete Account (Retain Tax/GST Records Anonymized)
                </option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="dr-notes"
                className="text-fg text-xs font-semibold"
              >
                Details (optional)
              </label>
              <Input
                id="dr-notes"
                name="notes"
                placeholder="Any specific details..."
              />
            </div>
          </div>
          <Button type="submit" disabled={reqPending}>
            {reqPending ? "Submitting..." : "Submit Privacy Request"}
          </Button>
          {reqState ? (
            <p
              role="status"
              className={`text-xs font-medium ${
                reqState.ok ? "text-success" : "text-danger"
              }`}
            >
              {reqState.message}
            </p>
          ) : null}
        </form>

        {requests.length > 0 ? (
          <ul className="space-y-2 pt-2 text-xs">
            {requests.map((r) => (
              <li
                key={r.id}
                className="border-border flex items-center justify-between rounded-lg border px-3 py-2"
              >
                <span className="font-semibold capitalize">
                  {r.type} request
                </span>
                <Badge>{r.status}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}
