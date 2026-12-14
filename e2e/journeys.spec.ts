import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.join(
  "C:",
  "Users",
  "ABHISHEK K",
  ".gemini",
  "antigravity",
  "brain",
  "527aa419-0b94-430f-9dd2-83cf7809de8e",
  "scratch",
);

const publicRoutes = [
  {
    path: "/",
    name: "home",
    heading: /honest multi-vendor shopping across india/i,
  },
  { path: "/search", name: "search", heading: /browse marketplace/i },
  {
    path: "/cart",
    name: "cart",
    heading: /your desicart bag is empty|shopping cart/i,
  },
  {
    path: "/quick",
    name: "quick",
    heading: /desicart quick delivery|nearby dark stores/i,
  },
  {
    path: "/pages/ranking-factors",
    name: "ranking",
    heading: /how desicart ranks search results/i,
  },
  {
    path: "/pages/dark-pattern-audit",
    name: "audit",
    heading: /dark-pattern self-audit/i,
  },
  {
    path: "/pages/grievance-officer",
    name: "grievance",
    heading: /customer care/i,
  },
];

test.describe("DesiCart Cross-Portal Journeys, Guards & WCAG 2.2 AA", () => {
  for (const route of publicRoutes) {
    test(`${route.path} renders cleanly and passes WCAG 2.2 AA`, async ({
      page,
    }, testInfo) => {
      fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.goto(route.path);
      await expect(
        page.getByRole("heading", { name: route.heading }).first(),
      ).toBeVisible();

      if (
        route.name === "home" ||
        route.name === "search" ||
        route.name === "cart"
      ) {
        await page.screenshot({
          path: path.join(
            SCREENSHOT_DIR,
            `${route.name}-${testInfo.project.name}.png`,
          ),
          fullPage: true,
        });
      }

      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      expect(axe.violations, `WCAG violations on ${route.path}`).toEqual([]);
    });
  }

  test("protected portals redirect unauthenticated visitors to /login", async ({
    page,
  }) => {
    for (const protectedPath of [
      "/account",
      "/seller",
      "/admin",
      "/delivery",
      "/hub",
      "/checkout",
    ]) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login\?next=/);
    }
  });
});
