import { expect, test } from "@playwright/test";

// Relies on packages/db/seed.ts (run by pretest:e2e) having created the
// DEMO-ORIENT-001 published lesson, the 12 draft lessons, and the
// reviewer@prototype.local staff account.

test("a guardian only ever sees the published demo lesson in the catalog, never a draft", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("link", { name: "Learn a skill" }).click();
  await expect(page).toHaveURL(/\/lessons$/);

  await expect(page.getByRole("link", { name: "Know the baseball diamond" })).toBeVisible();
  // None of the 12 unreviewed curriculum drafts should ever appear here.
  await expect(page.getByText("Dynamic baseball warm-up")).toHaveCount(0);

  await page.getByRole("link", { name: "Know the baseball diamond" }).click();
  await expect(page).toHaveURL(/\/lessons\/DEMO-ORIENT-001$/);
  await expect(page.getByRole("heading", { name: "Know the baseball diamond" })).toBeVisible();
  await expect(page.getByText("Name the main areas and positions on a baseball diamond.")).toBeVisible();

  // The transcript is visible without needing to press play — never audio-only.
  await expect(page.getByText("Let's look at the diamond.")).toBeVisible();

  // A draft lesson's URL is not reachable directly either, even signed in.
  await page.goto("/lessons/WELL-WARM-001");
  await expect(page.getByText(/not found|404/i)).toBeVisible();
});

test("a guardian cannot reach the admin review queue; a reviewer can and sees the drafts", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/admin/lessons");
  await expect(page.getByText(/not found|404/i)).toBeVisible();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill("reviewer@prototype.local");
  await page.getByLabel("Password").fill(process.env.SEED_REVIEWER_PASSWORD ?? "prototype-reviewer-only-dev-pw");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("link", { name: "Lesson review queue" }).click();
  await expect(page).toHaveURL(/\/admin\/lessons$/);
  await expect(page.getByText("Dynamic baseball warm-up")).toBeVisible();
  await expect(page.getByText("Draft — not for publication").first()).toBeVisible();

  await page.getByRole("link", { name: "Dynamic baseball warm-up" }).click();
  await expect(page).toHaveURL(/\/admin\/lessons\/WELL-WARM-001$/);
  await expect(page.getByText("Coach-reviewed dose pending")).toBeVisible();
});
