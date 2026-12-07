import { expect, test } from "@playwright/test";

test("a guardian can check in, log throwing, generate a plan, and see a safety block explained", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByLabel("Nickname").fill("Riley");
  await page.getByLabel("Age band").selectOption("9-12");
  await page.getByRole("button", { name: "Add player" }).click();
  await page.getByRole("link", { name: "Riley" }).click();
  await page.waitForURL(/\/dashboard\/players\//);

  // Pick an available day so a plan has something to schedule.
  await page.getByRole("checkbox", { name: "Mon" }).check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.getByRole("link", { name: "Weekly safety check-in and plan" }).click();
  await expect(page).toHaveURL(/\/plan$/);

  // Flag pain in the check-in, then confirm the plan is blocked with a plain-language reason.
  await page.getByText("Pain", { exact: true }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Check-in recorded.")).toBeVisible();

  await page.getByRole("button", { name: "Generate this week's plan" }).click();
  await expect(page.getByRole("heading", { name: "Training is paused for this player" })).toBeVisible();
  await expect(page.getByText(/most recent safety check-in flagged pain/i)).toBeVisible();

  // A clean check-in un-blocks it, and the plan + exclusions render.
  await page.getByText("Pain", { exact: true }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await page.getByRole("button", { name: "Generate this week's plan" }).click();
  await expect(page.getByText(/^Week of /)).toBeVisible();
  await expect(page.getByText("Prototype plan; parent supervision required.")).toBeVisible();

  // Log a throwing activity too.
  await page.getByLabel("Pitch count (if any)").fill("12");
  await page.getByRole("button", { name: "Log throwing activity" }).click();
  await expect(page.getByText("Throwing activity logged.")).toBeVisible();
});
