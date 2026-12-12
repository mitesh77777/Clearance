import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { admitFounder, removeFixtures } from "../support/database-fixtures";

const password = "synthetic administration browser passphrase";

async function openMail(page: Page, email: string, subject: string) {
  const key = process.env.CLEARANCE_LOCAL_MAIL_KEY;
  if (!key) throw new Error("Enable the local mailbox for Playwright.");
  let link: string | undefined;
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/local-mail", {
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${Buffer.from(`local:${key}`).toString("base64")}`,
        },
      });
      if (!response.ok()) return false;
      const messages: { to: string; subject: string; text: string }[] =
        await response.json();
      link = messages.findLast(
        (item) => item.to === email && item.subject === subject,
      )?.text;
      return Boolean(link);
    })
    .toBe(true);
  if (!link) throw new Error("Expected a synthetic mail link.");
  // Assign inside Chromium so test steps do not retain verification or invitation links.
  await page.evaluate((destination) => {
    location.href = destination;
  }, link);
}

async function createAccount(
  page: Page,
  name: string,
  email: string,
  currentPassword: string,
) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(currentPassword);
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/auth/sign-up/email",
      ),
      page.getByRole("button", { name: "Create account" }).click(),
    ]);
    if (response.status() === 200) {
      await expect(page.getByText(/check your inbox/i)).toBeVisible();
      return;
    }
    // Both viewport runs share a loopback address and Better Auth's real throttle.
    const seconds = Number(response.headerValue("retry-after")) || 10;
    await page.waitForTimeout(seconds * 1000 + 250);
  }
  throw new Error("Could not create the account.");
}

async function fillSignIn(page: Page, email: string, currentPassword: string) {
  async function submit() {
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(currentPassword);
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/auth/sign-in/email",
      ),
      page.getByRole("button", { name: "Sign in", exact: true }).click(),
    ]);
    return response;
  }
  let response = await submit();
  if (response.status() === 429) {
    // Both viewport runs share a loopback address and Better Auth's real throttle.
    await expect(page.getByText(/too many sign-in attempts/i)).toBeVisible();
    const seconds = Number(await response.headerValue("retry-after")) || 10;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000 + 250));
    response = await submit();
  }
  expect(response.status()).toBe(200);
}

async function checkFit(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function openWorkspacePage(page: Page, name: string) {
  const drawer = page.getByRole("button", {
    name: "Open workspace navigation",
  });
  if (await drawer.isVisible()) await drawer.click();
  await page
    .getByRole("navigation", { name: "Workspace", exact: true })
    .getByRole("link", { name, exact: true })
    .click();
}

test("onboards a customer, publishes the first document and transfers ownership", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(300_000);
  const suffix = randomUUID().slice(0, 8);
  const owner = `admin-owner-${suffix}@clearance.test`;
  const colleague = `admin-colleague-${suffix}@clearance.test`;
  const workspaceIds: string[] = [];
  const colleagueContext = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  const colleaguePage = await colleagueContext.newPage();
  try {
    await admitFounder(owner);

    // Approved customer registration and email verification.
    await page.goto("/sign-up");
    await createAccount(page, "Morgan Lee", owner, password);
    await openMail(page, owner, "Verify your Clearance email");
    await expect(
      page.getByText("Email verified. You can sign in now."),
    ).toBeVisible();
    await fillSignIn(page, owner, password);
    await expect(
      page.getByRole("heading", { name: "Your workspaces" }),
    ).toBeVisible();

    // Workspace creation and team setup.
    await page.getByRole("link", { name: "Create workspace" }).click();
    await page.getByLabel("Workspace name").fill("Northwind Studio");
    await page.getByRole("button", { name: "Create workspace" }).click();
    await expect(
      page.getByRole("heading", { name: "Teams", level: 1 }),
    ).toBeVisible();
    const workspace = new URL(page.url()).pathname.split("/")[2]!;
    workspaceIds.push(workspace);
    await page.getByLabel("Team name").fill("Finance");
    await page.getByRole("button", { name: "Create team" }).click();
    await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();

    // Employee invitation.
    await openWorkspacePage(page, "People");
    await page.getByLabel("Email address").fill(colleague);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText("Invitation sent.")).toBeVisible();

    await colleaguePage.goto("/");
    await openMail(
      colleaguePage,
      colleague,
      "Your Clearance workspace invitation",
    );
    await colleaguePage
      .getByRole("button", { name: "Create an account" })
      .click();
    await createAccount(colleaguePage, "Jordan Patel", colleague, password);
    await openMail(colleaguePage, colleague, "Verify your Clearance email");
    await expect(
      colleaguePage.getByText("Email verified. You can sign in now."),
    ).toBeVisible();
    await fillSignIn(colleaguePage, colleague, password);
    await colleaguePage.getByRole("button", { name: "Join workspace" }).click();
    await expect(
      colleaguePage.getByRole("heading", { name: "Northwind Studio" }),
    ).toBeVisible();

    // Invitation revocation is an explicit administrative action.
    const revoked = `admin-revoked-${suffix}@clearance.test`;
    await openWorkspacePage(page, "People");
    await page.getByLabel("Email address").fill(revoked);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText("Invitation sent.")).toBeVisible();
    // Wait for the revalidated list so the revoke control belongs to the new
    // invitation rather than the colleague's accepted one.
    await expect(page.getByText(revoked, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Revoke invitation" }).click();
    const revokeDialog = page.getByRole("dialog");
    await expect(revokeDialog).toBeVisible();
    const [revokeResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().includes(`/workspaces/${workspace}/people`),
      ),
      revokeDialog.getByRole("button", { name: "Revoke invitation" }).click(),
    ]);
    expect(revokeResponse.status()).toBe(200);
    // The action's streamed response completes after its transaction commits.
    await revokeResponse.finished();
    // Revocation takes effect on the next request.
    await page.reload();
    await expect(page.getByText("Revoked", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Revoke invitation" }),
    ).toHaveCount(0);

    // The founder publishes the first document without a separate self-grant.
    await openWorkspacePage(page, "Library");
    await expect(page.getByText("The Library is empty")).toBeVisible();
    await page.getByRole("link", { name: "New document" }).click();
    await page.getByLabel("Document title").fill("Travel handbook");
    await page.getByLabel("Format").selectOption("text");
    await page
      .getByLabel("Document content")
      .fill("Northwind staff may claim an evening cab with a paper receipt.");
    await page
      .getByRole("radio", { name: "Everyone in this workspace" })
      .check();
    await page.getByRole("button", { name: "Save draft" }).click();
    await page
      .getByRole("button", { name: "Publish saved draft", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish saved draft" })
      .click();
    await expect(page.getByText("Live in the Library.")).toBeVisible({
      timeout: 45_000,
    });

    // The employee reads the first publication and receives the first answer.
    await colleaguePage.goto(`/workspaces/${workspace}/library`);
    await expect(
      colleaguePage.getByRole("link", { name: /Travel handbook/ }),
    ).toBeVisible();
    await colleaguePage.goto(`/workspaces/${workspace}/ask`);
    await colleaguePage
      .getByRole("textbox", { name: "Ask a question" })
      .fill("Do I need a paper receipt?");
    await colleaguePage
      .getByRole("button", { name: "Ask", exact: true })
      .click();
    await expect(colleaguePage.getByText("Local test fixture")).toBeVisible();
    await expect(
      colleaguePage.getByRole("button", {
        name: "Source 1: Travel handbook",
      }),
    ).toBeVisible();
    await checkFit(colleaguePage);

    // Workspace settings: details, usage and ownership.
    await openWorkspacePage(page, "Settings");
    await expect(
      page.getByRole("heading", { name: "Settings", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(/360 credits today/)).toBeVisible();
    await checkFit(page);
    await page.screenshot({
      path: info.outputPath("workspace-settings.png"),
      animations: "disabled",
      fullPage: true,
    });
    await page.getByLabel("Workspace name").fill("Northwind Studio HQ");
    await page.getByRole("button", { name: "Save workspace name" }).click();
    await expect(page.getByText("Workspace details saved.")).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Switch workspace, current workspace Northwind Studio HQ",
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Transfer ownership" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog
      .getByLabel("New owner")
      .selectOption({ label: `Jordan Patel (${colleague})` });
    await dialog.getByRole("button", { name: "Transfer ownership" }).click();
    await expect(
      page.getByText(/Only the workspace owner can transfer ownership/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Transfer ownership" }),
    ).toHaveCount(0);

    // The invited employee is now the owner and can open settings.
    await colleaguePage.goto(`/workspaces/${workspace}/settings`);
    await expect(
      colleaguePage.getByRole("heading", { name: "Settings", level: 1 }),
    ).toBeVisible();
    await expect(
      colleaguePage.getByText(/The workspace owner is Jordan Patel/),
    ).toBeVisible();

    // Administrative activity records the changes.
    await openWorkspacePage(page, "Activity");
    await expect(page.getByText("Workspace details updated")).toBeVisible();
    await expect(
      page.getByText("Workspace ownership transferred"),
    ).toBeVisible();
    await expect(page.getByText("Invitation revoked")).toBeVisible();
    await checkFit(page);
  } finally {
    await removeFixtures([owner, colleague], workspaceIds).catch(() => {});
    await colleagueContext.close().catch(() => {});
  }
});
