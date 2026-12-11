import { expect, test } from "@playwright/test";

test("opens the app and applies the design tokens", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Clearance");
  await expect(
    page.getByRole("heading", { name: "Clearance", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(250, 249, 246)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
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
  await expect(page.getByRole("heading", { name: "Clearance" })).toBeVisible();
});
