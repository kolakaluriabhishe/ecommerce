---
trigger: model_decision
description: UI, Next.js App Router, Tailwind CSS v4, accessibility, and design system rules for DesiCart. Load when creating or modifying React components, pages, layouts, or styles.
---

# DesiCart UI & Next.js Rules

1. **Server Components Default**: Keep pages and layouts as Server Components. Use `"use client"` only on small interactive leaf components.
2. **Async Request APIs**: Always `await params`, `await searchParams`, `await cookies()`, and `await headers()`.
3. **Cache & Streaming**: Wrap dynamic/authenticated islands in `<Suspense>` with layout-matching skeletons. Invalidate `"use cache"` tags with `updateTag()` in Server Actions and `revalidateTag(..., 'max')` elsewhere.
4. **Design System & Originality**: Original DesiCart branding only (never copy Flipkart or other brands). Mobile-first (`360px` up, 4px spacing grid, light & dark themes, semantic tokens).
5. **States & Pagination**: Every list is paginated. Every screen handles loading, empty, error, and success states.
6. **Indian Localization & Compliance**: Format currency with `en-IN` (`₹1,23,456.00`) and dates in `Asia/Kolkata`. Display 30-day lowest price alongside discounts, separate sponsored ads from organic results, and never use dark patterns (no fake urgency, no pre-ticked consent boxes).
7. **Accessibility (WCAG 2.2 AA)**: Keyboard navigable, visible focus rings, labeled form controls, sufficient color contrast, descriptive `alt` text, and `next/image` + `next/font`.
