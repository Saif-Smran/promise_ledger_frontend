import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "DemoPass123!";
const LEAD_EMAIL = "lead@promiseledger.demo";
const ADMIN_EMAIL = "admin@promiseledger.demo";
const OTHER_CLIENT_EMAIL = "client@promiseledger.demo";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/login")),
    page.getByRole("button", { name: "Sign in" }).click(),
  ]);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

test.describe("PromiseLedger Acceptance Flow (requirements.md §8)", () => {
  test("executes all 7 end-to-end acceptance steps in a real browser", async ({
    page,
  }) => {
    const suffix = Date.now();
    const projectName = `E2E Acceptance ${suffix}`;
    const clientEmail = `e2e-client-${suffix}@promiseledger.local`;
    const devEmail = `e2e-dev-${suffix}@promiseledger.local`;

    // -------------------------------------------------------------------------
    // Setup: Lead creates a fresh project and invites a Client & Developer
    // -------------------------------------------------------------------------
    await signIn(page, LEAD_EMAIL, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/app\/projects/);

    await page.getByRole("link", { name: "New project" }).click();
    await expect(page).toHaveURL(/\/app\/projects\/new/);

    await page.locator("#project-name").fill(projectName);
    await page
      .locator("#project-description")
      .fill("Browser E2E acceptance test project.");
    await page.getByRole("button", { name: "Create project" }).click();

    await expect(page).toHaveURL(/\/app\/projects\/[^/]+\/overview/);
    const projectId = page.url().match(/\/app\/projects\/([^/]+)\/overview/)?.[1];
    expect(projectId).toBeTruthy();

    // Invite Client and Developer via Members page
    await page.getByRole("link", { name: "Members", exact: true }).click();
    await expect(page).toHaveURL(
      new RegExp(`/app/projects/${projectId}/members`),
    );

    await page.locator("#invite-email").fill(clientEmail);
    await page.locator("#invite-role").selectOption("CLIENT");
    await page.getByRole("button", { name: "Create invite" }).click();

    const clientInviteLinkInput = page.locator(
      'input[aria-label="Generated invite link"]',
    );
    await expect(clientInviteLinkInput).toBeVisible();
    await expect(page.getByText(clientEmail).first()).toBeVisible();
    const clientInviteUrl = await clientInviteLinkInput.inputValue();
    const clientInvitePath = new URL(clientInviteUrl).pathname;

    await page.locator("#invite-email").fill(devEmail);
    await page.locator("#invite-role").selectOption("DEVELOPER");
    await page.getByRole("button", { name: "Create invite" }).click();

    await expect(page.getByText(devEmail).first()).toBeVisible();
    const devInviteUrl = await clientInviteLinkInput.inputValue();
    const devInvitePath = new URL(devInviteUrl).pathname;

    await signOut(page);

    // Accept Developer invite
    await page.goto(devInvitePath);
    await expect(page.getByText(devEmail)).toBeVisible();
    await page.locator("#invite-name").fill("E2E Developer");
    await page.locator("#invite-password").fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Join project" }).click();
    await expect(page).toHaveURL(/\/app\/projects/);
    await signOut(page);

    // Accept Client invite
    await page.goto(clientInvitePath);
    await expect(page.getByText(clientEmail)).toBeVisible();
    await page.locator("#invite-name").fill("E2E Client");
    await page.locator("#invite-password").fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Join project" }).click();
    await expect(page).toHaveURL(/\/client\/projects/);
    await signOut(page);

    // -------------------------------------------------------------------------
    // Step 1: Lead uploads a transcript where client says "email login only"
    // -------------------------------------------------------------------------
    await signIn(page, LEAD_EMAIL, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/app\/projects/);
    await page.goto(`/app/projects/${projectId}/sources`);

    await page
      .locator("#source-raw-text")
      .fill(
        "Client: For v1, users must sign in using email login only for BDT 15000.",
      );
    await page.getByRole("button", { name: "Extract draft from notes" }).click();

    const reviewDraftLink = page.getByRole("link", {
      name: "Review generated draft",
    });
    await expect(reviewDraftLink).toBeVisible({ timeout: 90_000 });
    await reviewDraftLink.click();

    // -------------------------------------------------------------------------
    // Step 2: Team reviews the draft, Lead sends, Client approves it
    // -------------------------------------------------------------------------
    await expect(page).toHaveURL(
      new RegExp(`/app/projects/${projectId}/documents/[^/]+`),
    );
    await expect(page.getByText(/email login only/i).first()).toBeVisible();

    await page.getByRole("button", { name: "Send to client" }).click();
    await expect(page.getByText("Sent to client").first()).toBeVisible();

    await signOut(page);

    // Client logs in and approves Document #1
    await signIn(page, clientEmail, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/client\/projects/);
    await page.goto(`/client/projects/${projectId}/documents`);

    await page.getByRole("link", { name: /Review & decide/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/client/projects/${projectId}/documents/[^/]+`),
    );

    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();

    await expect(page.getByText("Approved").first()).toBeVisible();
    await signOut(page);

    // Lead creates a task linked to R-1 so Step 6 can verify "Needs review"
    await signIn(page, LEAD_EMAIL, DEMO_PASSWORD);
    await page.goto(`/app/projects/${projectId}/tasks`);
    await page.getByRole("button", { name: "Assign task" }).first().click();

    const assignReqSelect = page.locator("#assign-req");
    const firstReqValue = await assignReqSelect
      .locator("option", { hasText: /Email Login/i })
      .first()
      .getAttribute("value");
    expect(firstReqValue).toBeTruthy();
    await assignReqSelect.selectOption(firstReqValue!);

    await page.locator("#assign-title").fill("Implement email login flow");

    const assigneeSelect = page.locator("#assign-assignee");
    const devOptionValue = await assigneeSelect
      .locator("option", { hasText: "E2E Developer" })
      .getAttribute("value");
    if (devOptionValue) {
      await assigneeSelect.selectOption(devOptionValue);
    }

    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Assign task" })
      .click();
    await expect(page.getByText("Implement email login flow").first()).toBeVisible();
    await signOut(page);

    // -------------------------------------------------------------------------
    // Step 3: Client requests "add Google login"
    // -------------------------------------------------------------------------
    await signIn(page, clientEmail, DEMO_PASSWORD);
    await page.goto(`/client/projects/${projectId}/requests`);

    await page.locator("#new-feature-request-text").fill("add Google login");
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(page.getByText("add Google login").first()).toBeVisible();
    await page.getByRole("button", { name: "Submit request" }).first().click();
    await expect(
      page.locator("span", { hasText: "Under review" }).first(),
    ).toBeVisible();

    await signOut(page);

    // -------------------------------------------------------------------------
    // Step 4: Lead inspects CONFLICT verdict citing email login requirement
    // -------------------------------------------------------------------------
    await signIn(page, LEAD_EMAIL, DEMO_PASSWORD);
    await page.goto(`/app/projects/${projectId}/requests`);

    await expect(page.getByText("add Google login").first()).toBeVisible();
    await expect(
      page.locator("span", { hasText: "Conflict" }).first(),
    ).toBeVisible();
    await expect(page.getByText(/R-1/i).first()).toBeVisible();
    await expect(
      page.getByText(/email.*login/i).first(),
    ).toBeVisible();

    // -------------------------------------------------------------------------
    // Step 5: Lead accepts with cost & days; Client approves Change Document
    // -------------------------------------------------------------------------
    const actionSelect = page.locator('select[id^="accept-action-"]').first();
    await actionSelect.selectOption("UPDATE");

    const targetReqSelect = page.locator('select[id^="accept-target-"]').first();
    const targetVal = await targetReqSelect
      .locator("option", { hasText: /Email Login/i })
      .first()
      .getAttribute("value");
    expect(targetVal).toBeTruthy();
    await targetReqSelect.selectOption(targetVal!);

    await page.locator('input[id^="accept-cost-"]').first().fill("10000");
    await page.locator('input[id^="accept-days-"]').first().fill("5");
    await page
      .locator('input[id^="accept-title-"]')
      .first()
      .fill("Email and Google OAuth login");
    await page
      .locator('textarea[id^="accept-details-"]')
      .first()
      .fill("Support email/password login and Google OAuth login.");

    await page
      .getByRole("button", { name: "Accept & create Change Document" })
      .click();

    await expect(page.getByText("Change Document created").first()).toBeVisible();
    await signOut(page);

    // Client approves the Change Document
    await signIn(page, clientEmail, DEMO_PASSWORD);
    await page.goto(`/client/projects/${projectId}/requests`);

    await expect(page.getByText("+5 days").first()).toBeVisible();
    await page
      .getByRole("link", { name: /Review & approve change document/i })
      .click();

    await expect(page).toHaveURL(
      new RegExp(`/client/projects/${projectId}/documents/[^/]+`),
    );
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(page.getByText("Approved").first()).toBeVisible();

    await signOut(page);

    // -------------------------------------------------------------------------
    // Step 6: Old requirement version stays in history & task shows Needs review
    // -------------------------------------------------------------------------
    await signIn(page, LEAD_EMAIL, DEMO_PASSWORD);
    await page.goto(`/app/projects/${projectId}/requirements`);

    await page
      .getByRole("button", { name: "Toggle version history for R-1" })
      .click();
    await expect(page.getByText("Approved version ledger (2)")).toBeVisible();
    await expect(page.getByText(/email.*login/i).first()).toBeVisible();
    await expect(page.getByText("Email and Google OAuth login").first()).toBeVisible();

    await page.goto(`/app/projects/${projectId}/tasks`);
    await expect(page.getByText("Implement email login flow").first()).toBeVisible();
    await expect(
      page.locator("span", { hasText: "Needs review" }).first(),
    ).toBeVisible();

    await signOut(page);

    // -------------------------------------------------------------------------
    // Step 7: Role isolation — another client, developer, and admin are blocked
    // -------------------------------------------------------------------------
    // 7a. Another client cannot view this project
    await signIn(page, OTHER_CLIENT_EMAIL, DEMO_PASSWORD);
    await page.goto(`/client/projects/${projectId}/progress`);
    await expect(page.getByText("Project unavailable")).toBeVisible();
    await signOut(page);

    // 7b. Developer cannot mark tasks DONE in the UI
    await signIn(page, devEmail, DEMO_PASSWORD);
    await page.goto(`/app/projects/${projectId}/tasks`);
    const devStatusSelect = page.locator(
      'select[aria-label="Status for Implement email login flow"]',
    );
    await expect(devStatusSelect).toBeVisible();
    await expect(devStatusSelect.locator('option[value="DONE"]')).toHaveCount(0);
    await signOut(page);

    // 7c. Admin cannot view project sources and is redirected back to /admin/users
    await signIn(page, ADMIN_EMAIL, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/users/);
    await page.goto(`/app/projects/${projectId}/sources`);
    await expect(page).toHaveURL(/\/admin\/users/);
  });
});
