import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Phase 2 Auth, Guarding & DPDP Consent", () => {
  test("unauthenticated visitor to /account is redirected to /login", async ({
    page,
  }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
    await expect(
      page.getByRole("heading", { name: /sign in to desicart/i }),
    ).toBeVisible();
  });

  test("signup page renders with unchecked DPDP consent boxes and zero WCAG 2.2 AA violations", async ({
    page,
  }) => {
    await page.goto("/signup");
    const termsCheckbox = page.getByLabel(/accept the desicart terms/i);
    const marketingCheckbox = page.getByLabel(/optional offers/i);

    await expect(termsCheckbox).not.toBeChecked();
    await expect(marketingCheckbox).not.toBeChecked();

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(axeResults.violations).toEqual([]);
  });
});
