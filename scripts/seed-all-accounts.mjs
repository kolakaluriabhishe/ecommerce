/**
 * Creates/updates all 11 DesiCart role accounts (dev/staging only) with confirmed emails,
 * passwords, user_roles, seller store + team memberships, pickup location, and delivery partner record.
 *
 * Usage:
 *   Set SUPABASE_SECRET_KEY in .env.local (or env), then run:
 *   node --env-file=.env.local scripts/seed-all-accounts.mjs
 */
import { createClient } from "@supabase/supabase-js";

const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://octvwrprspfzpjprojnm.supabase.co";
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!secretKey) {
  console.error(
    "Missing SUPABASE_SECRET_KEY. Add it to .env.local from Supabase Dashboard -> Settings -> API Keys.",
  );
  process.exit(1);
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const SEED_ACCOUNTS = [
  {
    side: "Customer",
    role: "customer",
    email: "customer@desicart.test",
    password: "DesiCustomer#2026",
    fullName: "Asha Sharma",
    phone: "9876500001",
  },
  {
    side: "Seller Owner",
    role: "seller_owner",
    email: "seller.owner@desicart.test",
    password: "DesiSellerOwner#2026",
    fullName: "Vikramaditya Rao",
    phone: "9876500002",
  },
  {
    side: "Seller Ops",
    role: "seller_ops",
    email: "seller.ops@desicart.test",
    password: "DesiSellerOps#2026",
    fullName: "Priya Menon",
    phone: "9876500003",
  },
  {
    side: "Seller Catalog",
    role: "seller_catalog",
    email: "seller.catalog@desicart.test",
    password: "DesiSellerCat#2026",
    fullName: "Rohan Deshmukh",
    phone: "9876500004",
  },
  {
    side: "Super Admin",
    role: "super_admin",
    email: "super.admin@desicart.test",
    password: "DesiSuperAdmin#2026",
    fullName: "Ananya Iyer",
    phone: "9876500005",
  },
  {
    side: "Admin Catalog",
    role: "admin_catalog",
    email: "admin.catalog@desicart.test",
    password: "DesiAdminCat#2026",
    fullName: "Kabir Malhotra",
    phone: "9876500006",
  },
  {
    side: "Admin Finance",
    role: "admin_finance",
    email: "admin.finance@desicart.test",
    password: "DesiAdminFin#2026",
    fullName: "Meenakshi Sundaram",
    phone: "9876500007",
  },
  {
    side: "Admin Marketing",
    role: "admin_marketing",
    email: "admin.marketing@desicart.test",
    password: "DesiAdminMkt#2026",
    fullName: "Siddharth Verma",
    phone: "9876500008",
  },
  {
    side: "Admin Support",
    role: "admin_support",
    email: "admin.support@desicart.test",
    password: "DesiAdminSup#2026",
    fullName: "Neha Kulkarni",
    phone: "9876500009",
  },
  {
    side: "Delivery Partner",
    role: "delivery_partner",
    email: "delivery@desicart.test",
    password: "DesiDelivery#2026",
    fullName: "Arjun Yadav",
    phone: "9876500010",
  },
  {
    side: "Hub Staff",
    role: "hub_staff",
    email: "hub@desicart.test",
    password: "DesiHubStaff#2026",
    fullName: "Deepak Nair",
    phone: "9876500011",
  },
];

const { data: existingList, error: listErr } = await admin.auth.admin.listUsers(
  {
    page: 1,
    perPage: 1000,
  },
);
if (listErr) {
  console.error("Failed to list existing users:", listErr.message);
  process.exit(1);
}

const existingByEmail = new Map(
  (existingList.users ?? []).map((u) => [u.email?.toLowerCase(), u]),
);

const userIdsByRole = new Map();

for (const acc of SEED_ACCOUNTS) {
  const existing = existingByEmail.get(acc.email.toLowerCase());
  let userId;

  if (existing) {
    const { data: updated, error: updErr } =
      await admin.auth.admin.updateUserById(existing.id, {
        password: acc.password,
        email_confirm: true,
        user_metadata: { full_name: acc.fullName },
      });
    if (updErr) {
      console.error(`Failed updating ${acc.email}:`, updErr.message);
      process.exit(1);
    }
    userId = updated.user.id;
  } else {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: acc.email,
        password: acc.password,
        email_confirm: true,
        user_metadata: { full_name: acc.fullName },
      });
    if (createErr || !created.user) {
      console.error(`Failed creating ${acc.email}:`, createErr?.message);
      process.exit(1);
    }
    userId = created.user.id;
  }

  userIdsByRole.set(acc.role, userId);

  await admin.from("profiles").upsert({
    id: userId,
    full_name: acc.fullName,
    phone: acc.phone,
    status: "active",
    locale: "en-IN",
  });

  await admin.from("user_roles").upsert(
    {
      user_id: userId,
      role: acc.role,
      granted_by: userId,
    },
    { onConflict: "user_id,role" },
  );
}

// Seed default address for Customer
const customerId = userIdsByRole.get("customer");
if (customerId) {
  const { data: existingAddr } = await admin
    .from("addresses")
    .select("id")
    .eq("user_id", customerId)
    .limit(1);

  if (!existingAddr || existingAddr.length === 0) {
    await admin.from("addresses").insert({
      user_id: customerId,
      name: "Asha Sharma",
      phone: "9876500001",
      line1: "42, 100 Feet Road, Indiranagar",
      city: "Bengaluru",
      state_code: "KA",
      pincode: "560038",
      type: "home",
      is_default: true,
    });
  }
}

// Seed Seller store + team members if Phase 3 tables exist
const sellerOwnerId = userIdsByRole.get("seller_owner");
if (sellerOwnerId) {
  const { data: plan } = await admin
    .from("commission_plans")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (plan) {
    const { data: seller } = await admin
      .from("sellers")
      .upsert(
        {
          owner_id: sellerOwnerId,
          legal_name: "Kaveri Artisan Crafts Pvt. Ltd.",
          display_name: "Kaveri Crafts",
          slug: "kaveri-crafts",
          gstin: "29AABCK1234F1Z5",
          pan_masked: "AABCK****F",
          status: "active",
          kyc_status: "verified",
          commission_plan_id: plan.id,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();

    if (seller) {
      await admin.from("seller_public_profiles").upsert({
        seller_id: seller.id,
        display_name: "Kaveri Crafts",
        slug: "kaveri-crafts",
        gstin: "29AABCK1234F1Z5",
        support_email: "care@kavericrafts.in",
        is_active: true,
      });

      const opsId = userIdsByRole.get("seller_ops");
      const catId = userIdsByRole.get("seller_catalog");
      if (opsId) {
        await admin
          .from("seller_members")
          .upsert(
            {
              seller_id: seller.id,
              user_id: opsId,
              role: "seller_ops",
              status: "active",
            },
            { onConflict: "seller_id,user_id" },
          );
      }
      if (catId) {
        await admin
          .from("seller_members")
          .upsert(
            {
              seller_id: seller.id,
              user_id: catId,
              role: "seller_catalog",
              status: "active",
            },
            { onConflict: "seller_id,user_id" },
          );
      }

      const { data: locs } = await admin
        .from("pickup_locations")
        .select("id")
        .eq("seller_id", seller.id)
        .limit(1);
      if (!locs || locs.length === 0) {
        await admin.from("pickup_locations").insert({
          seller_id: seller.id,
          label: "Bengaluru Warehouse",
          contact_name: "Vikramaditya Rao",
          phone: "9876500002",
          line1: "Plot 18, Peenya Industrial Area",
          city: "Bengaluru",
          state_code: "KA",
          pincode: "560001",
          is_default: true,
        });
      }
    }
  }
}

// Seed Delivery Partner profile if Phase 11 table exists
const deliveryId = userIdsByRole.get("delivery_partner");
if (deliveryId) {
  await admin.from("delivery_partners").upsert(
    {
      user_id: deliveryId,
      vehicle_type: "scooter",
      vehicle_number: "KA01AB4567",
      hub_city: "Bengaluru",
      is_available: true,
    },
    { onConflict: "user_id" },
  );
}

console.log("Successfully provisioned all 11 DesiCart role accounts:");
console.table(
  SEED_ACCOUNTS.map((a) => ({
    Side: a.side,
    Role: a.role,
    Email: a.email,
    Password: a.password,
  })),
);
