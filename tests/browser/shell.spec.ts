import { expect, test } from "@playwright/test";

test("opens the app and applies the design tokens", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Clearance");
  await expect(
    page.getByRole("heading", { name: /Answers to company policy/, level: 1 }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(250, 249, 247)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(page.getByRole("button", { name: "Try Clearance" })).toHaveCount(
    0,
  );
  await expect(
    page.getByText(/Public interactive demo unavailable/),
  ).toBeVisible();
  const demo = await page.request.post("/demo", { maxRedirects: 0 });
  expect(demo.status()).toBe(404);
  const menu = page.getByRole("button", { name: "Open site navigation" });
  if (await menu.isVisible()) {
    await menu.click();
    const navigation = page.getByRole("dialog", { name: "Explore Clearance" });
    await expect(navigation).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.click();
    await navigation
      .getByRole("link", { name: "Sample company policies" })
      .click();
    await expect(navigation).not.toBeVisible();
    await expect(page).toHaveURL(/#sample-policies$/);
  }
});

test("returns home from an unavailable URL using the keyboard", async ({
  page,
}) => {
  const response = await page.goto("/absent");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  const link = page.getByRole("link", { name: "Return to Clearance" });
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: /Answers to company policy/ }),
  ).toBeVisible();
});
