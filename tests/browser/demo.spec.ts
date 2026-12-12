import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

const workspace = "35a9b3b5-17d0-4e01-8da8-5f3b74855d6b";
const askPath = "/workspaces/" + workspace + "/ask";

let demoDb: ReturnType<typeof postgres> | undefined;

test.beforeAll(async () => {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("Load .env.demo before running the demo test.");
  demoDb = postgres(url, { max: 1 });
  // Reset the demo-only ledgers so the test is repeatable.
  await demoDb`delete from clearance.demo_entry_log`;
  await demoDb`delete from clearance.demo_request_log`;
  await demoDb`delete from clearance.demo_visitor_usage`;
  await demoDb`delete from clearance.demo_rate_limit`;
  await demoDb`delete from clearance.ai_usage`;
});

test.afterAll(async () => {
  await demoDb?.end();
});

async function checkFit(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function switchPersona(page: Page, persona: string) {
  const select = page.getByLabel("Demo persona").filter({ visible: true });
  if (!(await select.isVisible())) {
    await page
      .getByRole("button", { name: "Open workspace navigation" })
      .click();
  }
  await expect(select).toBeVisible();
  await select.selectOption(persona);
  await page
    .getByRole("button", { name: "Switch persona" })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(askPath);
  await expect(
    page.getByRole("heading", { name: "What do you need to know?" }),
  ).toBeVisible();
}

async function submitQuestion(page: Page, question: string) {
  await page.getByRole("textbox", { name: "Ask a question" }).fill(question);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
}

test("one-click demo, recorded fallback, citations and permission-aware personas", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Answers to company policy/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("button", { name: "Try the demo" })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await checkFit(page);
  await page
    .getByRole("button", { name: "Try the demo" })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page).toHaveURL(askPath);
  await expect(page.getByText(/Fictional demo/).last()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What do you need to know?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Weekend on-call/ }),
  ).toBeVisible();
  await checkFit(page);

  // The deterministic adapter is disabled in the public demo, so the live
  // path is unavailable and the labelled recorded example is served.
  await page.getByRole("button", { name: /Weekend on-call/ }).click();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("Recorded example").first()).toBeVisible();
  await expect(
    page.getByText(/Scheduled weekend on-call employees/),
  ).toBeVisible();
  const citation = page.getByRole("button", {
    name: "Source 1: On-call Travel Policy",
  });
  await citation.click();
  const panel = page.getByRole("dialog", { name: "Source preview" });
  await expect(
    panel.getByRole("heading", { name: "On-call Travel Policy" }),
  ).toBeVisible();
  await expect(
    panel.getByText(/Employees on the scheduled weekend on-call rotation/),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(citation).toBeFocused();
  await checkFit(page);

  // Finance can read the restricted exception guide.
  await switchPersona(page, "finance");
  await expect(
    page.getByRole("button", { name: /Finance exceptions/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Finance exceptions/ }).click();
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("Recorded example").first()).toBeVisible();
  await expect(
    page.getByText(/Finance may approve one missing-receipt exception/),
  ).toBeVisible();
  const financeCitation = page.getByRole("button", {
    name: "Source 1: Finance Exception Desk Guide",
  });
  await financeCitation.click();
  await expect(
    panel.getByRole("heading", { name: "Finance Exception Desk Guide" }),
  ).toBeVisible();
  await expect(panel.getByText(/CAB-17/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(financeCitation).toBeFocused();

  // The employee persona cannot read the restricted guide. The recorded
  // example is the public partial answer with an explicit unresolved part.
  await switchPersona(page, "employee");
  await submitQuestion(page, "Who approves a missing cab receipt exception?");
  await expect(page.getByText("Recorded example").first()).toBeVisible();
  await expect(
    page.getByText(/does not name who approves a missing-receipt exception/),
  ).toBeVisible();
  await expect(
    page.getByText("Who approves a missing-receipt exception?"),
  ).toBeVisible();
  await expect(page.getByText("Finance Exception Desk Guide")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Finance Exception Desk Guide/ }),
  ).toHaveCount(0);
  await checkFit(page);

  // The demo navigation exposes only Ask and Library.
  const nav = page
    .getByRole("navigation", { name: "Workspace", exact: true })
    .filter({ visible: true });
  if (!(await nav.isVisible())) {
    await page
      .getByRole("button", { name: "Open workspace navigation" })
      .click();
  }
  await expect(
    nav.getByRole("link", { name: "Ask", exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Library", exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "People", exact: true }),
  ).toHaveCount(0);
  await expect(
    nav.getByRole("link", { name: "Settings", exact: true }),
  ).toHaveCount(0);
  await expect(
    nav.getByRole("link", { name: "Gaps", exact: true }),
  ).toHaveCount(0);
  await expect(
    nav.getByRole("link", { name: "Documents", exact: true }),
  ).toHaveCount(0);

  // Registration is closed in the public demo.
  const signUp = await page.request.post("/api/auth/sign-up/email", {
    data: {
      name: "Synthetic",
      email: "synthetic@example.test",
      password: "synthetic-demo-passphrase",
    },
  });
  expect(signUp.status()).toBe(403);
  await page.screenshot({
    path: info.outputPath("demo-ask.png"),
    animations: "disabled",
  });
});
