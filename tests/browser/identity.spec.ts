import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../support/database-fixtures";

const password = "synthetic browser passphrase";
const replacement = "updated synthetic browser passphrase";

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

test.afterAll(async () => {
  await migrator.end();
});

test("verified founder onboards a colleague, delegates access and revokes a live session", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  const suffix = randomUUID().slice(0, 8);
  const owner = `owner-${suffix}@clearance.test`;
  const colleague = `colleague-${suffix}@clearance.test`;
  const workspaceIds: string[] = [];
  const colleagueContext = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  const colleaguePage = await colleagueContext.newPage();
  try {
    await admitFounder(owner);
    await page.goto("/sign-up");
    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
    await checkFit(page);
    await page.screenshot({
      path: info.outputPath("sign-up.png"),
      animations: "disabled",
    });
    await page.getByLabel("Full name").fill("Morgan Lee");
    await page.getByLabel("Email address").fill(owner);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/check your inbox/i)).toBeVisible();
    await openMail(page, owner, "Verify your Clearance email");
    await expect(
      page.getByText("Email verified. You can sign in now."),
    ).toBeVisible();
    await fillSignIn(page, owner, password);
    await expect(
      page.getByRole("heading", { name: "Your workspaces" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Create workspace" }).click();
    await expect(
      page.getByRole("heading", { name: "Name your workspace" }),
    ).toBeVisible();
    await checkFit(page);
    await page.screenshot({
      path: info.outputPath("create-workspace.png"),
      animations: "disabled",
    });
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
    await openWorkspacePage(page, "People");
    await expect(page.getByText("No invitations yet.")).toBeVisible();
    await page.getByLabel("Email address").fill(colleague);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText("Invitation sent.")).toBeVisible();
    await checkFit(page);
    await page.screenshot({
      path: info.outputPath("people.png"),
      animations: "disabled",
    });

    await colleaguePage.goto("/");
    await openMail(
      colleaguePage,
      colleague,
      "Your Clearance workspace invitation",
    );
    await colleaguePage
      .getByRole("button", { name: "Create an account" })
      .click();
    await colleaguePage.getByLabel("Full name").fill("Jordan Patel");
    await colleaguePage.getByLabel("Email address").fill(colleague);
    await colleaguePage.getByLabel("Password", { exact: true }).fill(password);
    await colleaguePage.getByRole("button", { name: "Create account" }).click();
    await expect(colleaguePage.getByText(/check your inbox/i)).toBeVisible();
    await openMail(colleaguePage, colleague, "Verify your Clearance email");
    await expect(
      colleaguePage.getByText("Email verified. You can sign in now."),
    ).toBeVisible();
    await fillSignIn(colleaguePage, colleague, password);
    await colleaguePage.getByRole("button", { name: "Join workspace" }).click();
    await expect(
      colleaguePage.getByRole("heading", { name: "Northwind Studio" }),
    ).toBeVisible();
    await expect(
      colleaguePage.getByText("You haven’t been added to a team yet."),
    ).toBeVisible();
    await colleaguePage.goto(`/workspaces/${workspace}/people`);
    await expect(
      colleaguePage.getByRole("heading", { name: "Page unavailable" }),
    ).toBeVisible();

    await page.reload();
    await page.getByText("Manage Jordan Patel’s access").click();
    await page.getByRole("checkbox", { name: "Finance" }).check();
    await page.getByRole("button", { name: "Save publishing access" }).click();
    await expect(page.getByText("Publishing access saved.")).toBeVisible();
    await openWorkspacePage(page, "Teams");
    await page
      .getByLabel("Workspace member")
      .selectOption({ label: `Jordan Patel (${colleague})` });
    await page.getByRole("button", { name: "Add to team" }).click();
    await expect(
      page.getByRole("button", { name: "Remove Jordan Patel" }),
    ).toBeVisible();
    await colleaguePage.goto(`/workspaces/${workspace}`);
    await expect(
      colleaguePage.getByText("Finance", { exact: true }),
    ).toBeVisible();

    await openWorkspacePage(page, "People");
    await page.getByText("Manage Morgan Lee’s access").click();
    await page.getByRole("checkbox", { name: "Finance" }).check();
    await page.getByRole("button", { name: "Save publishing access" }).click();
    await expect(page.getByText("Publishing access saved.")).toBeVisible();

    const library = "/workspaces/" + workspace + "/library";
    await openWorkspacePage(page, "Library");
    await expect(page.getByText("The Library is empty")).toBeVisible();
    await page.getByRole("link", { name: "New document" }).click();
    await page.getByLabel("Upload file").setInputFiles({
      name: "Policy.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(
        "## Reimbursement\n\nNorthwind staff may claim an evening cab.\n\nKeep a **paper receipt** with your claim.\n\n![External image](https://invalid.test/synthetic.png)\n\n<script>synthetic text</script>",
      ),
    });
    await expect(page.getByRole("status")).toContainText("File loaded");
    await page.getByLabel("Document title").fill("Travel handbook");
    await page.getByLabel("Policy effective date").fill("2026-11-01");
    await page.getByRole("radio", { name: "Selected teams" }).check();
    await page.getByRole("checkbox", { name: "Finance" }).check();
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    const preview = page.getByRole("region", { name: "Document preview" });
    await expect(preview.getByText("paper receipt")).toBeVisible();
    await expect(preview.locator("img, script")).toHaveCount(0);
    await checkFit(page);
    await page.screenshot({
      path: info.outputPath("document-editor.png"),
      animations: "disabled",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Save draft" }).click();
    const publish = page.getByRole("button", {
      name: "Publish saved draft",
      exact: true,
    });
    await expect(publish).toBeVisible();
    await publish.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog").getByText("paper receipt"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(publish).toBeFocused();
    await publish.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish saved draft" })
      .click();
    await expect(page.getByText("Live in the Library.")).toBeVisible({
      timeout: 45_000,
    });

    await colleaguePage.goto(library);
    await expect(
      colleaguePage.getByRole("link", { name: /Travel handbook/ }),
    ).toBeVisible();
    await checkFit(colleaguePage);
    await colleaguePage.screenshot({
      path: info.outputPath("readable-library.png"),
      animations: "disabled",
    });
    await colleaguePage
      .getByRole("searchbox", { name: "Search the Library", exact: true })
      .fill("paper receipt");
    await colleaguePage
      .getByRole("button", { name: "Search", exact: true })
      .click();
    await expect(
      colleaguePage.getByText("1 document", { exact: true }),
    ).toBeVisible();
    await colleaguePage.getByRole("link", { name: /Travel handbook/ }).click();
    await expect(
      colleaguePage.getByText("Northwind staff may claim an evening cab."),
    ).toBeVisible();
    await expect(
      colleaguePage.getByRole("link", { name: "Manage documents" }),
    ).toHaveCount(0);
    await colleaguePage
      .getByRole("link", { name: "Link to paragraph 2" })
      .click();
    await expect(colleaguePage.getByText("Linked paragraph")).toBeVisible();
    await expect(colleaguePage.locator("#p-2")).toBeFocused();
    const restricted =
      new URL(colleaguePage.url()).pathname +
      new URL(colleaguePage.url()).search;
    await checkFit(colleaguePage);
    await colleaguePage.screenshot({
      path: info.outputPath("document-reader.png"),
      animations: "disabled",
      fullPage: true,
    });
    await page.goto(restricted);
    await expect(
      page.getByRole("heading", { name: "Page unavailable" }),
    ).toBeVisible();

    const ask = "/workspaces/" + workspace + "/ask";
    await colleaguePage.goto(ask);
    await expect(
      colleaguePage.getByRole("heading", { name: "What do you need to know?" }),
    ).toBeVisible();
    await expect(
      colleaguePage.getByRole("textbox", { name: "Ask a question" }),
    ).toBeInViewport();
    await colleaguePage
      .getByRole("textbox", { name: "Ask a question" })
      .fill("Do I need a paper receipt?");
    await colleaguePage
      .getByRole("button", { name: "Ask", exact: true })
      .click();
    await expect(colleaguePage.getByText("Local test fixture")).toBeVisible();
    await expect(
      colleaguePage.getByRole("textbox", { name: "Ask a follow-up" }),
    ).toBeInViewport();
    const citation = colleaguePage.getByRole("button", {
      name: "Source 1: Travel handbook",
    });
    await citation.focus();
    await colleaguePage.keyboard.press("Enter");
    const panel = colleaguePage.getByRole("dialog", { name: "Source preview" });
    await expect(panel.getByText("Linked paragraph")).toBeVisible();
    await expect(
      panel.getByRole("heading", { name: "Travel handbook" }),
    ).toBeVisible();
    await checkFit(colleaguePage);
    await colleaguePage.keyboard.press("Escape");
    await expect(citation).toBeFocused();
    const row = colleaguePage
      .getByRole("region", { name: "Sources" })
      .getByRole("button", { name: /Travel handbook/ });
    await row.click();
    await expect(panel.getByText("Linked paragraph")).toBeVisible();
    const narrow = (info.project.use.viewport?.width ?? 1280) < 768;
    expect(await panel.evaluate((element) => element.matches(":modal"))).toBe(
      narrow,
    );
    if (narrow) {
      expect(
        await panel.evaluate((element) =>
          Math.round(element.getBoundingClientRect().width),
        ),
      ).toBe(info.project.use.viewport?.width);
    }
    await panel.getByRole("button", { name: "Close source preview" }).click();
    await expect(row).toBeFocused();
    const denyCitation = (url: URL) =>
      url.pathname === "/api/ask/" + workspace &&
      url.searchParams.has("paragraph");
    await colleaguePage.route(
      denyCitation,
      (route) => route.fulfill({ status: 404 }),
      { times: 1 },
    );
    await row.click();
    await expect(
      panel.getByText("This source is no longer available."),
    ).toBeVisible();
    await expect(panel.getByText("Linked paragraph")).toHaveCount(0);
    await colleaguePage.keyboard.press("Escape");
    await expect(row).toBeFocused();
    await colleaguePage
      .getByRole("button", { name: "Summarize the policy" })
      .click();
    await expect(
      colleaguePage.getByRole("textbox", { name: "Ask a follow-up" }),
    ).toHaveValue(/summarize the policy/);
    await colleaguePage
      .getByRole("button", { name: "New conversation" })
      .click();
    await expect(
      colleaguePage.getByRole("textbox", { name: "Ask a question" }),
    ).toBeFocused();
    await colleaguePage
      .getByRole("textbox", { name: "Ask a question" })
      .fill("unmatchablezebra");
    await colleaguePage
      .getByRole("button", { name: "Ask", exact: true })
      .click();
    await expect(
      colleaguePage.getByRole("heading", {
        name: "I couldn’t find enough evidence",
      }),
    ).toBeVisible();
    await page.goto(ask);
    await page
      .getByRole("textbox", { name: "Ask a question" })
      .fill("Do I need a paper receipt?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "I couldn’t find enough evidence" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Source [0-9]/ }),
    ).toHaveCount(0);

    const [other] = await migrator`
      insert into clearance.workspace (name) values ('Evergreen Studio') returning id
    `;
    const otherId = String(other?.id);
    workspaceIds.push(otherId);
    await migrator`
      insert into clearance.membership (workspace_id, user_id, role, publish_everyone)
      select ${otherId}, id, 'owner', true from clearance.auth_user where email = ${owner}
    `;
    const otherLibrary = "/workspaces/" + otherId + "/library";
    await page.goto(otherLibrary);
    await page.getByRole("link", { name: "New document" }).click();
    await page.getByLabel("Document title").fill("Travel handbook");
    await page.getByLabel("Format").selectOption("text");
    await page
      .getByLabel("Document content")
      .fill("Evergreen staff should use the shuttle service.");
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
    await page.getByRole("link", { name: "Open in Library" }).click();
    await expect(
      page.getByText("Evergreen staff should use the shuttle service."),
    ).toBeVisible();
    await colleaguePage.goto(new URL(page.url()).pathname);
    await expect(
      colleaguePage.getByRole("heading", { name: "Page unavailable" }),
    ).toBeVisible();
    await colleaguePage.goto(restricted);

    await page.goto("/workspaces/" + otherId + "/ask");
    await page
      .getByRole("textbox", { name: "Ask a question" })
      .fill("Should I use the shuttle service?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(
      page.getByText("Evergreen staff should use the shuttle service."),
    ).toBeVisible();
    const switcher = page.getByRole("button", { name: /^Switch workspace/ });
    await switcher.click();
    await page
      .getByRole("dialog", { name: "Your workspaces" })
      .getByRole("link", { name: /Northwind Studio/ })
      .click();
    await expect(page).toHaveURL(ask);
    await expect(
      page.getByText("Evergreen staff should use the shuttle service."),
    ).toHaveCount(0);
    await expect(
      page.getByRole("textbox", { name: "Ask a question" }),
    ).toBeEmpty();

    await page.goto("/workspaces/" + workspace + "/people");
    await page.getByText("Manage Jordan Patel’s access").click();
    const removal = page.getByRole("button", { name: "Remove member" });
    await removal.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(removal).toBeFocused();
    await removal.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove member" })
      .click();
    await expect(page.getByText("Jordan Patel", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole("heading", { name: "Members" })).toBeFocused();
    await colleaguePage.reload();
    await expect(
      colleaguePage.getByRole("heading", { name: "Page unavailable" }),
    ).toBeVisible();

    await switcher.click();
    const workspaces = page.getByRole("dialog", { name: "Your workspaces" });
    await expect(workspaces).toBeVisible();
    await workspaces.getByRole("link", { name: "Manage workspaces" }).click();
    await page.getByRole("link", { name: /northwind studio/i }).click();
    await expect(
      page.getByRole("heading", { name: "Northwind Studio" }),
    ).toBeVisible();
    await page.getByLabel("Account menu for Morgan Lee").click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(owner);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(
      page.getByText(/password reset link is on its way/i),
    ).toBeVisible();
    await openMail(page, owner, "Reset your Clearance password");
    await page.getByLabel("New password").fill(replacement);
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(
      page.getByText("Password updated. Sign in with your new password."),
    ).toBeVisible();
    await fillSignIn(page, owner, replacement);
    await expect(
      page.getByRole("heading", { name: "Your workspaces" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /northwind studio/i }),
    ).toBeVisible();
  } finally {
    await colleagueContext.close();
    await removeFixtures([owner, colleague], workspaceIds);
  }
});
