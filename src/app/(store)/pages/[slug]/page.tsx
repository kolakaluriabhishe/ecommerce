import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { createPublicClient } from "@/lib/supabase/public";

const BUILTIN_FALLBACK_PAGES: Record<string, { title: string; body: string }> =
  {
    "ranking-factors": {
      title: "How DesiCart Ranks Search Results",
      body: "1. Text Relevance (Postgres full-text + typo similarity)\n2. Stock Availability & PIN Serviceability\n3. Verified Customer Rating & Review Volume\n4. Seller Fulfilment SLA & Freshness\n\nSponsored placements are always stored separately and clearly badged Sponsored.",
    },
    "dark-pattern-audit": {
      title: "Annual Dark-Pattern Self-Audit Certificate",
      body: "DesiCart complies with CCPA Guidelines for Prevention and Regulation of Dark Patterns:\n- No fake urgency or synthetic timers\n- No basket sneaking or forced actions\n- No pre-ticked consent boxes\n- Genuine 30-day lowest price from Postgres price_history\n- One-step membership cancellation and DPDP privacy controls.",
    },
    "grievance-officer": {
      title: "Customer Care & Grievance Officer",
      body: "DesiCart Marketplace Pvt. Ltd.\nRegistered Office: 100 Feet Road, Indiranagar, Bengaluru 560038\nCustomer Care: care@desicart.in\nGrievance Officer: grievance@desicart.in (Ack SLA: 48h, Resolution SLA: 30 days).",
    },
  };

async function getCachedCmsPage(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`cms:page:${slug}`);

  try {
    const supabase = createPublicClient();
    const { data } = await supabase
      .from("cms_pages")
      .select("title, body_markdown")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();
    if (data) return { title: data.title, body: data.body_markdown };
  } catch {
    // Use statutory fallback if DB is not yet seeded
  }
  return BUILTIN_FALLBACK_PAGES[slug] ?? null;
}

async function CmsPageContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getCachedCmsPage(slug);
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Card className="space-y-4 p-6 sm:p-8">
        <h1 className="text-fg text-2xl font-extrabold">{page.title}</h1>
        <div className="text-fg-muted space-y-3 text-sm leading-relaxed whitespace-pre-line">
          {page.body}
        </div>
      </Card>
    </div>
  );
}

export default function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-3xl p-8">Loading...</div>}
    >
      <CmsPageContent params={params} />
    </Suspense>
  );
}
