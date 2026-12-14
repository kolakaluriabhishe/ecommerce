import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/search`, changeFrequency: "hourly", priority: 0.9 },
  ];

  try {
    const supabase = createPublicClient();
    const [{ data: categories }, { data: products }] = await Promise.all([
      supabase
        .from("categories")
        .select("slug, updated_at")
        .eq("is_active", true)
        .limit(200),
      supabase
        .from("products")
        .select("slug, updated_at")
        .eq("status", "approved")
        .limit(1000),
    ]);

    for (const c of categories ?? []) {
      entries.push({
        url: `${baseUrl}/c/${c.slug}`,
        lastModified: c.updated_at,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }

    for (const p of products ?? []) {
      entries.push({
        url: `${baseUrl}/p/${p.slug}`,
        lastModified: p.updated_at,
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  } catch {
    // Graceful fallback before migrations/seed
  }

  return entries;
}
