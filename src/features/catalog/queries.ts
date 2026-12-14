import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

export interface SearchFilters {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  origin?: string;
  inStock?: boolean;
  sort?: "relevance" | "price_asc" | "price_desc" | "rating" | "newest";
  page?: number;
}

export async function getCachedHomeCatalog() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog:home");

  const supabase = createPublicClient();
  const [{ data: categories }, { data: brands }, { data: products }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name, slug, image_path")
        .eq("is_active", true)
        .is("parent_id", null)
        .order("sort")
        .limit(8),
      supabase
        .from("brands")
        .select("id, name, slug")
        .eq("is_active", true)
        .order("name")
        .limit(20),
      supabase.rpc("search_products", {
        p_sort: "newest",
        p_limit: 12,
        p_offset: 0,
      }),
    ]);

  return {
    categories: categories ?? [],
    brands: brands ?? [],
    featuredProducts: products ?? [],
  };
}

export async function getCachedFilterFacets() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog:facets");

  const supabase = createPublicClient();
  const [{ data: categories }, { data: brands }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, parent_id")
      .eq("is_active", true)
      .order("sort"),
    supabase
      .from("brands")
      .select("id, name, slug")
      .eq("is_active", true)
      .order("name"),
  ]);

  return {
    categories: categories ?? [],
    brands: brands ?? [],
  };
}

export async function searchCatalogProducts(filters: SearchFilters) {
  const supabase = createPublicClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = 24;
  const offset = (page - 1) * pageSize;

  const { data, error } = await supabase.rpc("search_products", {
    p_query: filters.q?.trim() || null,
    p_category_slug: filters.category || null,
    p_brand_slug: filters.brand || null,
    p_min_price_paise:
      filters.minPrice !== undefined ? filters.minPrice * 100 : null,
    p_max_price_paise:
      filters.maxPrice !== undefined ? filters.maxPrice * 100 : null,
    p_min_rating: filters.rating ?? null,
    p_origin: filters.origin || null,
    p_in_stock_only: Boolean(filters.inStock),
    p_sort: filters.sort ?? "relevance",
    p_limit: pageSize,
    p_offset: offset,
  });

  if (error) {
    return { items: [], total: 0, page, pageSize };
  }

  const rows = data ?? [];
  const total = rows[0]?.total_count ? Number(rows[0].total_count) : 0;
  return { items: rows, total, page, pageSize };
}

export async function getCachedProductBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`product:${slug}`);

  const supabase = createPublicClient();
  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();

  if (!product) return null;

  const [
    { data: category },
    { data: brand },
    { data: returnPolicy },
    { data: media },
    { data: variants },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("id", product.category_id)
      .maybeSingle(),
    supabase
      .from("brands")
      .select("id, name, slug")
      .eq("id", product.brand_id)
      .maybeSingle(),
    product.return_policy_id
      ? supabase
          .from("return_policies")
          .select("*")
          .eq("id", product.return_policy_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("product_media")
      .select("*")
      .eq("product_id", product.id)
      .order("sort"),
    supabase
      .from("product_variants")
      .select("*")
      .eq("product_id", product.id)
      .eq("is_active", true),
  ]);

  const variantIds = (variants ?? []).map((v) => v.id);
  const { data: listings } = variantIds.length
    ? await supabase
        .from("listings")
        .select("*")
        .in("variant_id", variantIds)
        .eq("status", "active")
        .order("price_paise", { ascending: true })
    : { data: [] };

  const listingIds = (listings ?? []).map((l) => l.id);
  const sellerIds = [...new Set((listings ?? []).map((l) => l.seller_id))];

  const [{ data: invRows }, { data: priceRows }, { data: sellerProfiles }] =
    await Promise.all([
      listingIds.length
        ? supabase.from("inventory").select("*").in("listing_id", listingIds)
        : Promise.resolve({ data: [] }),
      listingIds.length
        ? supabase
            .from("price_history")
            .select("listing_id, price_paise, effective_from")
            .in("listing_id", listingIds)
        : Promise.resolve({ data: [] }),
      sellerIds.length
        ? supabase
            .from("seller_public_profiles")
            .select("*")
            .in("seller_id", sellerIds)
            .eq("is_active", true)
        : Promise.resolve({ data: [] }),
    ]);

  const { data: similar } = await supabase.rpc("search_products", {
    p_category_slug: category?.slug ?? null,
    p_limit: 4,
    p_offset: 0,
  });

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const lowest30dMap: Record<string, number> = {};
  for (const ph of priceRows ?? []) {
    if (new Date(ph.effective_from).getTime() >= thirtyDaysAgo) {
      const prev = lowest30dMap[ph.listing_id];
      if (prev === undefined || ph.price_paise < prev) {
        lowest30dMap[ph.listing_id] = ph.price_paise;
      }
    }
  }

  return {
    product,
    category,
    brand,
    returnPolicy,
    media: media ?? [],
    variants: variants ?? [],
    listings: listings ?? [],
    inventory: invRows ?? [],
    priceHistory: priceRows ?? [],
    lowest30dMap,
    sellerProfiles: sellerProfiles ?? [],
    similar: (similar ?? []).filter((s) => s.product_id !== product.id),
  };
}

export async function getCachedSellerPublicProfile(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`seller-public:${slug}`);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("seller_public_profiles")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  return data;
}
