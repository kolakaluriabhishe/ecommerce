-- DesiCart All-Role Test Accounts (Development / Staging Only)
-- Run in Supabase SQL Editor if you prefer SQL over `node --env-file=.env.local scripts/seed-all-accounts.mjs`.
-- Creates confirmed auth.users + auth.identities + profiles + user_roles for all 11 authenticated roles.

DO $$
DECLARE
  v_accounts jsonb := '[
    {"email":"customer@desicart.test","password":"DesiCustomer#2026","name":"Asha Sharma","phone":"9876500001","role":"customer"},
    {"email":"seller.owner@desicart.test","password":"DesiSellerOwner#2026","name":"Vikramaditya Rao","phone":"9876500002","role":"seller_owner"},
    {"email":"seller.ops@desicart.test","password":"DesiSellerOps#2026","name":"Priya Menon","phone":"9876500003","role":"seller_ops"},
    {"email":"seller.catalog@desicart.test","password":"DesiSellerCat#2026","name":"Rohan Deshmukh","phone":"9876500004","role":"seller_catalog"},
    {"email":"super.admin@desicart.test","password":"DesiSuperAdmin#2026","name":"Ananya Iyer","phone":"9876500005","role":"super_admin"},
    {"email":"admin.catalog@desicart.test","password":"DesiAdminCat#2026","name":"Kabir Malhotra","phone":"9876500006","role":"admin_catalog"},
    {"email":"admin.finance@desicart.test","password":"DesiAdminFin#2026","name":"Meenakshi Sundaram","phone":"9876500007","role":"admin_finance"},
    {"email":"admin.marketing@desicart.test","password":"DesiAdminMkt#2026","name":"Siddharth Verma","phone":"9876500008","role":"admin_marketing"},
    {"email":"admin.support@desicart.test","password":"DesiAdminSup#2026","name":"Neha Kulkarni","phone":"9876500009","role":"admin_support"},
    {"email":"delivery@desicart.test","password":"DesiDelivery#2026","name":"Arjun Yadav","phone":"9876500010","role":"delivery_partner"},
    {"email":"hub@desicart.test","password":"DesiHubStaff#2026","name":"Deepak Nair","phone":"9876500011","role":"hub_staff"}
  ]'::jsonb;
  v_acc jsonb;
  v_uid uuid;
  v_enc_pw text;
BEGIN
  FOR v_acc IN SELECT * FROM jsonb_array_elements(v_accounts)
  LOOP
    SELECT id INTO v_uid FROM auth.users WHERE email = v_acc ->> 'email';
    v_enc_pw := extensions.crypt(v_acc ->> 'password', extensions.gen_salt('bf'));

    IF v_uid IS NULL THEN
      v_uid := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
      )
      VALUES (
        '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
        v_acc ->> 'email', v_enc_pw, now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', v_acc ->> 'name'),
        now(), now(), '', '', '', ''
      );

      INSERT INTO auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
      )
      VALUES (
        gen_random_uuid(), v_uid,
        jsonb_build_object('sub', v_uid::text, 'email', v_acc ->> 'email', 'email_verified', true),
        'email', v_uid::text, now(), now(), now()
      );
    ELSE
      UPDATE auth.users
      SET encrypted_password = v_enc_pw,
          email_confirmed_at = COALESCE(email_confirmed_at, now()),
          updated_at = now()
      WHERE id = v_uid;
    END IF;

    UPDATE public.profiles
    SET full_name = v_acc ->> 'name',
        phone = v_acc ->> 'phone',
        status = 'active'
    WHERE id = v_uid;

    INSERT INTO public.user_roles (user_id, role, granted_by)
    VALUES (v_uid, (v_acc ->> 'role')::public.app_role, v_uid)
    ON CONFLICT (user_id, role) DO NOTHING;
  END LOOP;
END
$$;
