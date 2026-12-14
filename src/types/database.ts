export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type TableDef<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown> = Partial<Row>,
  Update extends Record<string, unknown> = Partial<Row>,
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Rel[];
  ComputedFields: never;
};

export type AppRole =
  | "guest"
  | "customer"
  | "seller_owner"
  | "seller_ops"
  | "seller_catalog"
  | "super_admin"
  | "admin_catalog"
  | "admin_finance"
  | "admin_marketing"
  | "admin_support"
  | "delivery_partner"
  | "hub_staff";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      profiles: TableDef<{
        id: string;
        full_name: string | null;
        phone: string | null;
        avatar_path: string | null;
        status: string;
        locale: string;
        created_at: string;
        updated_at: string;
      }>;
      user_roles: TableDef<{
        id: string;
        user_id: string;
        role: AppRole;
        granted_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      addresses: TableDef<{
        id: string;
        user_id: string;
        name: string;
        phone: string;
        line1: string;
        line2: string | null;
        landmark: string | null;
        city: string;
        state_code: string;
        pincode: string;
        lat: number | null;
        lng: number | null;
        type: string;
        is_default: boolean;
        created_at: string;
        updated_at: string;
      }>;
      consents: TableDef<{
        id: string;
        user_id: string;
        purpose: string;
        granted: boolean;
        version: string;
        at: string;
        created_at: string;
        updated_at: string;
      }>;
      data_requests: TableDef<{
        id: string;
        user_id: string;
        type: string;
        status: string;
        notes: string | null;
        resolved_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      audit_logs: TableDef<{
        id: string;
        actor_id: string | null;
        actor_role: string | null;
        action: string;
        entity_type: string;
        entity_id: string | null;
        reason: string | null;
        before_data: Json | null;
        after_data: Json | null;
        created_at: string;
      }>;
      commission_plans: TableDef<{
        id: string;
        name: string;
        default_rate_bps: number;
        fixed_fee_paise: number;
        tcs_rate_bps: number;
        fee_gst_bps: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      sellers: TableDef<{
        id: string;
        owner_id: string;
        legal_name: string;
        display_name: string;
        slug: string;
        gstin: string | null;
        msme_no: string | null;
        pan_masked: string | null;
        status: string;
        kyc_status: string;
        kyc_rejection_reason: string | null;
        commission_plan_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      seller_public_profiles: TableDef<{
        seller_id: string;
        display_name: string;
        slug: string;
        gstin: string | null;
        msme_no: string | null;
        support_website: string | null;
        support_email: string | null;
        rating_avg: number;
        rating_count: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      seller_members: TableDef<{
        id: string;
        seller_id: string;
        user_id: string;
        role: string;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      seller_documents: TableDef<{
        id: string;
        seller_id: string;
        doc_type: string;
        storage_path: string;
        status: string;
        rejection_reason: string | null;
        reviewed_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      seller_bank_accounts: TableDef<{
        id: string;
        seller_id: string;
        account_holder: string;
        account_no_masked: string;
        ifsc: string;
        provider_account_id: string | null;
        is_primary: boolean;
        verified_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      pickup_locations: TableDef<{
        id: string;
        seller_id: string;
        label: string;
        contact_name: string;
        phone: string;
        line1: string;
        line2: string | null;
        city: string;
        state_code: string;
        pincode: string;
        lat: number | null;
        lng: number | null;
        is_default: boolean;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      categories: TableDef<{
        id: string;
        parent_id: string | null;
        name: string;
        slug: string;
        path: string;
        image_path: string | null;
        sort: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      attributes: TableDef<{
        id: string;
        code: string;
        name: string;
        data_type: string;
        options: Json;
        is_filterable: boolean;
        created_at: string;
        updated_at: string;
      }>;
      category_attributes: TableDef<{
        id: string;
        category_id: string;
        attribute_id: string;
        is_required: boolean;
        is_variant_axis: boolean;
        sort: number;
        created_at: string;
        updated_at: string;
      }>;
      brands: TableDef<{
        id: string;
        name: string;
        slug: string;
        logo_path: string | null;
        is_verified: boolean;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      return_policies: TableDef<{
        id: string;
        name: string;
        window_days: number;
        is_returnable: boolean;
        is_replaceable: boolean;
        conditions: string | null;
        created_at: string;
        updated_at: string;
      }>;
      products: TableDef<{
        id: string;
        category_id: string;
        brand_id: string;
        proposed_by_seller_id: string | null;
        title: string;
        slug: string;
        description: string;
        highlights: Json;
        specs: Json;
        country_of_origin: string;
        importer_details: string | null;
        warranty: string | null;
        return_policy_id: string | null;
        status: string;
        rating_avg: number;
        rating_count: number;
        created_at: string;
        updated_at: string;
      }>;
      product_variants: TableDef<{
        id: string;
        product_id: string;
        options: Json;
        barcode: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      product_media: TableDef<{
        id: string;
        product_id: string;
        variant_id: string | null;
        path: string;
        type: string;
        alt: string;
        sort: number;
        created_at: string;
        updated_at: string;
      }>;
      listings: TableDef<{
        id: string;
        seller_id: string;
        variant_id: string;
        sku: string;
        mrp_paise: number;
        price_paise: number;
        gst_rate_bps: number;
        hsn: string;
        status: string;
        best_before: string | null;
        dispatch_days: number;
        created_at: string;
        updated_at: string;
      }>;
      inventory: TableDef<{
        id: string;
        listing_id: string;
        location_id: string;
        on_hand: number;
        reserved: number;
        low_stock_at: number;
        created_at: string;
        updated_at: string;
      }>;
      inventory_movements: TableDef<{
        id: string;
        inventory_id: string;
        delta_on_hand: number;
        delta_reserved: number;
        reason: string;
        ref_type: string | null;
        ref_id: string | null;
        actor_id: string | null;
        created_at: string;
      }>;
      price_history: TableDef<{
        id: string;
        listing_id: string;
        price_paise: number;
        mrp_paise: number;
        effective_from: string;
        effective_to: string | null;
        created_at: string;
      }>;
      serviceable_pincodes: TableDef<{
        id: string;
        pincode: string;
        city: string;
        state_code: string;
        is_serviceable: boolean;
        cod_available: boolean;
        delivery_days_min: number;
        delivery_days_max: number;
        created_at: string;
        updated_at: string;
      }>;
      shipping_rates: TableDef<{
        id: string;
        name: string;
        min_order_paise: number;
        max_order_paise: number | null;
        fee_paise: number;
        gst_rate_bps: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      recently_viewed: TableDef<{
        id: string;
        user_id: string;
        product_id: string;
        viewed_at: string;
        created_at: string;
        updated_at: string;
      }>;
      stock_alerts: TableDef<{
        id: string;
        user_id: string;
        listing_id: string;
        is_active: boolean;
        notified_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      price_alerts: TableDef<{
        id: string;
        user_id: string;
        listing_id: string;
        target_price_paise: number;
        is_active: boolean;
        notified_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      search_logs: TableDef<{
        id: string;
        user_id: string | null;
        query: string;
        results_count: number;
        created_at: string;
      }>;
      carts: TableDef<{
        id: string;
        user_id: string;
        created_at: string;
        updated_at: string;
      }>;
      cart_items: TableDef<{
        id: string;
        cart_id: string;
        listing_id: string;
        qty: number;
        created_at: string;
        updated_at: string;
      }>;
      saved_items: TableDef<{
        id: string;
        user_id: string;
        listing_id: string;
        created_at: string;
        updated_at: string;
      }>;
      wishlists: TableDef<{
        id: string;
        user_id: string;
        name: string;
        is_default: boolean;
        created_at: string;
        updated_at: string;
      }>;
      wishlist_items: TableDef<{
        id: string;
        wishlist_id: string;
        listing_id: string;
        created_at: string;
        updated_at: string;
      }>;
      coupons: TableDef<{
        id: string;
        code: string;
        title: string;
        type: string;
        value: number;
        min_order_paise: number;
        max_discount_paise: number | null;
        funded_by: string;
        seller_id: string | null;
        scope: string;
        scope_id: string | null;
        usage_limit: number | null;
        per_user_limit: number;
        starts_at: string;
        ends_at: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      coupon_redemptions: TableDef<{
        id: string;
        coupon_id: string;
        user_id: string;
        order_id: string | null;
        discount_paise: number;
        created_at: string;
      }>;
      bank_offers: TableDef<{
        id: string;
        bank_name: string;
        payment_method: string;
        discount_bps: number;
        min_order_paise: number;
        max_discount_paise: number;
        starts_at: string;
        ends_at: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      sale_events: TableDef<{
        id: string;
        name: string;
        slug: string;
        starts_at: string;
        ends_at: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      sale_event_listings: TableDef<{
        id: string;
        sale_event_id: string;
        listing_id: string;
        sale_price_paise: number;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      order_item_transitions: TableDef<{
        from_status: string;
        to_status: string;
        allowed_roles: AppRole[];
        requires_reason: boolean;
      }>;
      orders: TableDef<{
        id: string;
        order_no: string;
        user_id: string;
        address_snapshot: Json;
        status: string;
        mrp_total_paise: number;
        seller_discount_paise: number;
        coupon_discount_paise: number;
        coin_discount_paise: number;
        delivery_fee_paise: number;
        tax_total_paise: number;
        grand_total_paise: number;
        payment_method: string;
        coupon_code: string | null;
        idempotency_key: string;
        placed_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      shipments: TableDef<{
        id: string;
        order_id: string;
        seller_id: string;
        pickup_location_id: string | null;
        courier: string | null;
        awb: string | null;
        label_path: string | null;
        manifest_id: string | null;
        status: string;
        promised_at: string | null;
        delivered_at: string | null;
        delivery_otp_hash: string | null;
        created_at: string;
        updated_at: string;
      }>;
      order_items: TableDef<{
        id: string;
        order_id: string;
        shipment_id: string;
        listing_id: string;
        seller_id: string;
        snapshot: Json;
        qty: number;
        mrp_paise: number;
        unit_price_paise: number;
        seller_discount_paise: number;
        coupon_discount_paise: number;
        coin_discount_paise: number;
        taxable_paise: number;
        cgst_paise: number;
        sgst_paise: number;
        igst_paise: number;
        total_paise: number;
        status: string;
        return_window_ends_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      order_events: TableDef<{
        id: string;
        order_id: string;
        shipment_id: string | null;
        order_item_id: string | null;
        from_status: string | null;
        to_status: string;
        actor_id: string | null;
        actor_role: string | null;
        reason: string | null;
        metadata: Json;
        created_at: string;
      }>;
      stock_reservations: TableDef<{
        id: string;
        order_id: string;
        listing_id: string;
        inventory_id: string;
        qty: number;
        expires_at: string;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      payments: TableDef<{
        id: string;
        order_id: string;
        provider: string;
        provider_order_id: string | null;
        provider_payment_id: string | null;
        amount_paise: number;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      payment_events: TableDef<{
        id: string;
        provider: string;
        provider_event_id: string;
        event_type: string;
        payload: Json;
        processed_at: string;
      }>;
      invoices: TableDef<{
        id: string;
        order_id: string;
        shipment_id: string;
        invoice_no: string;
        storage_path: string;
        issued_at: string;
        created_at: string;
        updated_at: string;
      }>;
      notifications: TableDef<{
        id: string;
        user_id: string;
        channel: string;
        template_code: string;
        title: string;
        body: string;
        status: string;
        retry_count: number;
        metadata: Json;
        read_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      notification_preferences: TableDef<{
        id: string;
        user_id: string;
        channel: string;
        category: string;
        enabled: boolean;
        created_at: string;
        updated_at: string;
      }>;
      return_requests: TableDef<{
        id: string;
        order_item_id: string;
        user_id: string;
        seller_id: string;
        type: string;
        reason: string;
        photos: Json;
        status: string;
        pickup_at: string | null;
        qc_result: string | null;
        created_at: string;
        updated_at: string;
      }>;
      refunds: TableDef<{
        id: string;
        order_id: string;
        order_item_id: string | null;
        payment_id: string;
        return_request_id: string | null;
        provider_refund_id: string | null;
        amount_paise: number;
        reason: string;
        status: string;
        initiated_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      ledger_entries: TableDef<{
        id: string;
        tx_group_id: string;
        account_code: string;
        entity_type: string;
        entity_id: string | null;
        debit_paise: number;
        credit_paise: number;
        order_id: string | null;
        settlement_id: string | null;
        memo: string;
        created_at: string;
      }>;
      settlements: TableDef<{
        id: string;
        seller_id: string;
        period_start: string;
        period_end: string;
        gross_paise: number;
        commission_paise: number;
        fees_paise: number;
        fee_gst_paise: number;
        tcs_paise: number;
        return_deduction_paise: number;
        net_payout_paise: number;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      payouts: TableDef<{
        id: string;
        settlement_id: string;
        seller_id: string;
        bank_account_id: string;
        provider_transfer_id: string | null;
        amount_paise: number;
        status: string;
        paid_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      cod_collections: TableDef<{
        id: string;
        shipment_id: string;
        delivery_partner_id: string | null;
        expected_paise: number;
        collected_paise: number;
        status: string;
        deposited_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      reviews: TableDef<{
        id: string;
        order_item_id: string;
        product_id: string;
        user_id: string;
        rating: number;
        title: string;
        body: string;
        seller_reply: string | null;
        seller_replied_at: string | null;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      tickets: TableDef<{
        id: string;
        ticket_no: string;
        user_id: string;
        order_id: string | null;
        subject: string;
        category: string;
        status: string;
        priority: string;
        created_at: string;
        updated_at: string;
      }>;
      ticket_messages: TableDef<{
        id: string;
        ticket_id: string;
        sender_id: string;
        body: string;
        is_internal: boolean;
        created_at: string;
      }>;
      grievances: TableDef<{
        id: string;
        complaint_no: string;
        user_id: string;
        order_id: string | null;
        nch_reference: string | null;
        subject: string;
        details: string;
        status: string;
        ack_deadline_at: string;
        resolution_deadline_at: string;
        resolution_notes: string | null;
        resolved_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      cms_pages: TableDef<{
        id: string;
        slug: string;
        title: string;
        body_markdown: string;
        is_published: boolean;
        created_at: string;
        updated_at: string;
      }>;
      feature_flags: TableDef<{
        key: string;
        enabled: boolean;
        description: string;
        updated_at: string;
      }>;
      coin_ledger: TableDef<{
        id: string;
        user_id: string;
        delta_coins: number;
        reason: string;
        ref_type: string | null;
        ref_id: string | null;
        expires_at: string | null;
        created_at: string;
      }>;
      memberships: TableDef<{
        id: string;
        user_id: string;
        plan_id: string;
        status: string;
        starts_at: string;
        ends_at: string;
        cancelled_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      membership_plans: TableDef<{
        id: string;
        name: string;
        price_paise: number;
        duration_days: number;
        benefits: Json;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      ad_campaigns: TableDef<{
        id: string;
        seller_id: string;
        listing_id: string;
        name: string;
        daily_budget_paise: number;
        cpc_bid_paise: number;
        spent_paise: number;
        status: string;
        created_at: string;
        updated_at: string;
      }>;
      delivery_partners: TableDef<{
        id: string;
        user_id: string;
        vehicle_type: string;
        vehicle_number: string;
        hub_city: string;
        is_available: boolean;
        earnings_paise: number;
        created_at: string;
        updated_at: string;
      }>;
      delivery_assignments: TableDef<{
        id: string;
        shipment_id: string;
        partner_id: string;
        type: string;
        status: string;
        pod_photo_path: string | null;
        failure_reason: string | null;
        fee_paise: number;
        completed_at: string | null;
        created_at: string;
        updated_at: string;
      }>;
      hubs: TableDef<{
        id: string;
        code: string;
        name: string;
        city: string;
        state_code: string;
        pincode: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      hub_scans: TableDef<{
        id: string;
        hub_id: string;
        shipment_id: string;
        scanned_by: string;
        scan_type: string;
        bag_code: string | null;
        notes: string | null;
        created_at: string;
      }>;
      dark_stores: TableDef<{
        id: string;
        code: string;
        name: string;
        city: string;
        pincode: string;
        lat: number;
        lng: number;
        service_radius_km: number;
        eta_minutes: number;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }>;
      dark_store_inventory: TableDef<{
        id: string;
        dark_store_id: string;
        listing_id: string;
        on_hand: number;
        created_at: string;
        updated_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      admin_review_seller: {
        Args: {
          p_seller_id: string;
          p_kyc_status: string;
          p_status: string;
          p_reason?: string | null;
        };
        Returns: undefined;
      };
      admin_moderate_listing: {
        Args: {
          p_listing_id: string;
          p_listing_status: string;
          p_product_status?: string | null;
          p_reason?: string | null;
        };
        Returns: undefined;
      };
      search_products: {
        Args: {
          p_query?: string | null;
          p_category_slug?: string | null;
          p_brand_slug?: string | null;
          p_min_price_paise?: number | null;
          p_max_price_paise?: number | null;
          p_min_rating?: number | null;
          p_origin?: string | null;
          p_in_stock_only?: boolean;
          p_sort?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          product_id: string;
          slug: string;
          title: string;
          brand_name: string;
          category_slug: string;
          country_of_origin: string;
          rating_avg: number;
          rating_count: number;
          listing_id: string;
          price_paise: number;
          mrp_paise: number;
          lowest_30d_paise: number;
          available_stock: number;
          image_path: string | null;
          total_count: number;
        }[];
      };
      merge_guest_cart: {
        Args: { p_items: Json };
        Returns: undefined;
      };
      quote_cart: {
        Args: {
          p_items: Json;
          p_pincode?: string | null;
          p_coupon_code?: string | null;
        };
        Returns: Json;
      };
      place_order: {
        Args: {
          p_address_id: string;
          p_payment_method: string;
          p_coupon_code?: string | null;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      confirm_payment: {
        Args: {
          p_provider: string;
          p_provider_order_id: string;
          p_provider_payment_id: string;
          p_provider_event_id: string;
          p_amount_paise: number;
          p_payload?: Json;
        };
        Returns: Json;
      };
      advance_shipment_status: {
        Args: {
          p_shipment_id: string;
          p_to_status: string;
          p_courier?: string | null;
          p_awb?: string | null;
          p_otp?: string | null;
          p_reason?: string | null;
        };
        Returns: Json;
      };
      cancel_order_item: {
        Args: { p_order_item_id: string; p_reason: string };
        Returns: Json;
      };
      request_return: {
        Args: {
          p_order_item_id: string;
          p_type: string;
          p_reason: string;
          p_photos?: Json;
        };
        Returns: string;
      };
      create_refund: {
        Args: {
          p_order_id: string;
          p_order_item_id: string | null;
          p_amount_paise: number;
          p_reason: string;
        };
        Returns: string;
      };
      generate_settlement: {
        Args: { p_seller_id: string; p_period_end?: string };
        Returns: string;
      };
      redeem_coins: {
        Args: { p_coins: number; p_order_id: string };
        Returns: number;
      };
    };
    Enums: {
      app_role: AppRole;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
