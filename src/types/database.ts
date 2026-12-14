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
