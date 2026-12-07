import { expect, test } from "@playwright/test";

test("guardian can sign up, add a player, log out, and log back in to see it persisted", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(email)).toBeVisible();

  await page.getByLabel("Nickname").fill("Jordan");
  await page.getByLabel("Age band").selectOption("9-12");
  await page.getByRole("button", { name: "Add player" }).click();

  await expect(page.getByRole("link", { name: "Jordan" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Jordan" })).toBeVisible();
});

test("an attacker cannot open another family's player page directly", async ({ page, request, baseURL }) => {
  const victimEmail = `victim-${Date.now()}@example.com`;
  const attackerEmail = `attacker-${Date.now()}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(victimEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByLabel("Nickname").fill("Secret Kid");
  await page.getByLabel("Age band").selectOption("9-12");
  await page.getByRole("button", { name: "Add player" }).click();
  await page.getByRole("link", { name: "Secret Kid" }).click();
  await page.waitForURL(/\/dashboard\/players\//);
  const playerUrl = page.url();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/signup");
  await page.getByLabel("Email").fill(attackerEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(playerUrl);
  await expect(page.getByText(/not found|404/i)).toBeVisible();

  const health = await request.get(`${baseURL}/api/health`);
  expect(health.ok()).toBeTruthy();
});
