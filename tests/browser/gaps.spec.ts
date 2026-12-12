import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  saveDocument,
  updatePublication,
} from "../../src/server/documents/documents";
import {
  claimIndexJob,
  connectIndexer,
  finishIndexJob,
} from "../../src/server/documents/worker";
import { auth, verifiedActor } from "../../src/server/identity/auth";
import { appOrigin } from "../../src/server/identity/mail";
import {
  createWorkspace,
  manageWorkspace,
} from "../../src/server/identity/workspaces";
import {
  admitFounder,
  migrator,
  removeFixtures,
} from "../support/database-fixtures";

const password = "synthetic gap browser passphrase";
const suffix = randomUUID().slice(0, 8);
const ownerEmail = `gap-owner-${suffix}@clearance.test`;
const employeeEmail = `gap-employee-${suffix}@clearance.test`;
const emails = [ownerEmail, employeeEmail];
const workspaces: string[] = [];
const indexer = connectIndexer();

test.afterAll(async () => {
  try {
    await removeFixtures(emails, workspaces);
  } finally {
    // The shared migrator is closed by the identity spec's teardown.
    await indexer.end();
  }
});

async function account(name: string, email: string) {
  await admitFounder(email);
  const post = (operation: string, body: object) =>
    auth().handler(
      new Request(appOrigin() + "/api/auth/" + operation, {
        method: "POST",
        headers: { Origin: appOrigin(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  const submit = async (operation: string, body: object) => {
    let response = await post(operation, body);
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after")) || 10;
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000 + 250));
      response = await post(operation, body);
    }
    return response;
  };
  const signup = await submit("sign-up/email", { name, email, password });
  expect(signup.status).toBe(200);
  await migrator`update clearance.auth_user set email_verified = true where email = ${email}`;
  const response = await submit("sign-in/email", { email, password });
  expect(response.status).toBe(200);
  const headers = new Headers({
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  });
  const actor = await verifiedActor(headers);
  if (!actor) throw new Error("Expected a verified fixture account.");
  return { id: actor.id, name, headers };
}

async function fillSignIn(page: Page, email: string) {
  async function submit() {
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/auth/sign-in/email",
      ),
      page.getByRole("button", { name: "Sign in", exact: true }).click(),
    ]);
    return response;
  }
  await page.goto("/sign-in");
  let response = await submit();
  if (response.status() === 429) {
    await expect(page.getByText(/too many sign-in attempts/i)).toBeVisible();
    const seconds = Number(await response.headerValue("retry-after")) || 10;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000 + 250));
    response = await submit();
  }
  expect(response.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Your workspaces" }),
  ).toBeVisible();
}

test("submits a gap from Ask, revises guidance and resolves it", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  const owner = await account("Gap Owner", ownerEmail);
  const employee = await account("Gap Employee", employeeEmail);
  const workspace = await createWorkspace(owner.headers, "Gap Browser Studio");
  workspaces.push(workspace);
  await migrator`insert into clearance.membership (workspace_id, user_id) values (${workspace}, ${employee.id})`;
  await manageWorkspace(owner.headers, workspace, {
    operation: "publisher.update",
    userId: owner.id,
    everyone: true,
    teams: [],
  });
  const document = await saveDocument(owner.headers, workspace, null, null, {
    title: "Travel Handbook",
    source:
      "## Weekend travel\n\nA weekend cab claim requires an itemised receipt.",
    format: "markdown",
    effectiveOn: "2026-10-05",
    audience: "everyone",
    teams: [],
    owner: null,
    editors: null,
  });
  await updatePublication(owner.headers, workspace, document, 1, "publish");
  const job = await claimIndexJob(indexer);
  if (job) {
    expect(await finishIndexJob(indexer, job)).toBe(true);
  } else {
    // The server's background worker may claim the job before this test does.
    await expect
      .poll(async () => {
        const [row] = await migrator`
          select status from clearance.index_job
          where workspace_id = ${workspace} and document_id = ${document}
          order by created_at desc limit 1
        `;
        return row?.status;
      })
      .toBe("published");
  }

  const employeeContext = await browser.newContext({
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  const employeePage = await employeeContext.newPage();
  try {
    await fillSignIn(employeePage, employeeEmail);
    const ask = `/workspaces/${workspace}/ask`;
    await employeePage.goto(ask);
    await employeePage
      .getByRole("textbox", { name: "Ask a question" })
      .fill("Who approves a sabbatical?");
    await employeePage
      .getByRole("button", { name: "Ask", exact: true })
      .click();
    await expect(
      employeePage.getByRole("heading", {
        name: "I couldn’t find enough evidence",
      }),
    ).toBeVisible();
    const gapTrigger = employeePage.getByRole("button", {
      name: /Submit a gap/,
    });
    await expect(gapTrigger).toBeVisible();
    await gapTrigger.click();
    const dialog = employeePage.getByRole("dialog", {
      name: "Submit a knowledge gap",
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Question to send")).toHaveValue(
      "Who approves a sabbatical?",
    );
    await expect(dialog.getByLabel("Send to")).toContainText("Travel Handbook");
    await dialog.getByRole("button", { name: "Submit gap" }).click();
    await expect(dialog.getByText("Gap submitted")).toBeVisible();
    await dialog.getByRole("link", { name: "View your submission" }).click();
    await expect(
      employeePage.getByRole("heading", { name: "Knowledge gap" }),
    ).toBeVisible();
    await expect(employeePage.getByText("Awaiting owner review")).toBeVisible();
    const gapUrl = employeePage.url();

    await fillSignIn(page, ownerEmail);
    await page.goto(`/workspaces/${workspace}/gaps`);
    await expect(
      page.getByRole("heading", { name: "Knowledge gaps" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Who approves a sabbatical/ }).click();
    await expect(
      page.getByRole("heading", { name: "Knowledge gap" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start review" }).click();
    await expect(page.locator(".gap-status")).toHaveText("In review");
    await page.getByRole("link", { name: "Open document editor" }).click();
    await expect(
      page.getByRole("heading", { name: "Travel Handbook" }),
    ).toBeVisible();
    await page
      .getByLabel("Document content")
      .fill(
        "## Weekend travel\n\nA weekend cab claim requires an itemised receipt.\n\n## Sabbatical\n\nFinance approves a sabbatical after the people lead reviews the request.",
      );
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(
      page.getByRole("button", { name: "Publish saved draft", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Publish saved draft", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish saved draft" })
      .click();
    await expect(page.getByText("Draft 2")).toBeVisible({ timeout: 45_000 });
    await page.goto(gapUrl);
    await page.getByRole("button", { name: "Verify resolution" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Verify resolution" })
      .click();
    await expect(page.getByRole("button", { name: "Resolve gap" })).toBeVisible(
      { timeout: 45_000 },
    );
    await page.getByRole("button", { name: "Resolve gap" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Resolve gap" })
      .click();
    await expect(page.locator(".gap-status")).toHaveText("Resolved");

    await employeePage.goto(gapUrl);
    await expect(employeePage.locator(".gap-status")).toHaveText("Resolved");
    await expect(employeePage.getByText("Verified answer")).toBeVisible();
  } finally {
    await employeeContext.close();
  }
});
