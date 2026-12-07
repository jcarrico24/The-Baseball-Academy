import { expect, test } from "@playwright/test";

test("a guardian can run a guided session, record a result, and see it on the progress page", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByLabel("Nickname").fill("Jordan");
  await page.getByLabel("Age band").selectOption("9-12");
  await page.getByRole("button", { name: "Add player" }).click();
  await page.getByRole("link", { name: "Jordan" }).click();
  await page.waitForURL(/\/dashboard\/players\//);

  await page.getByRole("checkbox", { name: "Mon" }).check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.getByRole("link", { name: "Weekly safety check-in and plan" }).click();
  await expect(page).toHaveURL(/\/plan$/);

  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Check-in recorded.")).toBeVisible();
  await page.getByRole("button", { name: "Generate this week's plan" }).click();
  await expect(page.getByText(/^Week of /)).toBeVisible();

  // Open the first scheduled session from the generated plan's list.
  await page.locator(".card ul li a").first().click();
  await page.waitForURL(/\/plan\/items\//);
  await expect(page.getByRole("heading", { name: "Steps" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Safety reminder" })).toBeVisible();

  await page.getByLabel(/What did you notice/).fill("8 of 10 clean catches");
  await page.getByLabel(/One thing the player learned/).fill("how to get in front of the ball");
  await page.getByRole("button", { name: "Mark session complete" }).click();
  await expect(page.getByText(/Notes: 8 of 10 clean catches/)).toBeVisible();
  await expect(page.getByText(/One thing learned: how to get in front of the ball/)).toBeVisible();

  // A second visit to the same item shows the saved result, not the form again.
  await page.reload();
  await expect(page.getByText(/Notes: 8 of 10 clean catches/)).toBeVisible();
  await expect(page.getByLabel(/What did you notice/)).toHaveCount(0);

  await page.getByRole("link", { name: /Back to Jordan's plan/ }).click();
  await page.getByRole("link", { name: "Back to Jordan" }).click();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page).toHaveURL(/\/progress$/);

  await expect(page.getByText(/not a validated measure of skill mastery/i)).toBeVisible();
  await expect(page.getByText(/practiced 1 time/)).toBeVisible();
  await expect(page.getByText(/One thing learned: how to get in front of the ball/)).toBeVisible();
});
