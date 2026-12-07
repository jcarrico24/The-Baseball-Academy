import { expect, test } from "@playwright/test";

test("a guardian can export their data and request deletion from the privacy page", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/dashboard\/privacy$/);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^baseball-academy-export-\d{4}-\d{2}-\d{2}\.json$/);

  await page.getByRole("button", { name: "Request account deletion" }).click();
  await page.getByRole("button", { name: "Yes, request deletion" }).click();
  await expect(page.getByText(/A deletion request is pending/)).toBeVisible();

  // Re-visiting doesn't offer the button again, or create a second request.
  await page.reload();
  await expect(page.getByText(/A deletion request is pending/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Request account deletion" })).toHaveCount(0);
});

test("a mutating request without the CSRF header is rejected, even with a valid session cookie", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Simulates what a cross-site attacker's forged request can actually
  // send: the browser auto-attaches the session cookie, but the attacker's
  // page cannot read this origin's csrf_token cookie to put it in a header.
  const status = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin" });
    return response.status;
  });
  expect(status).toBe(403);

  // Proof it was actually blocked, not a no-op success: the session is
  // still live.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
