import { expect, test } from "@playwright/test";

// M7 pilot readiness: a guardian submitting usability/comprehension
// feedback, and a staff account reading it in the triage queue. Does not
// and cannot simulate the actual pilot (real families, real usability
// sessions, a real coach's review) — see README.md's M7 section for why.

async function loginAsStaff(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("a guardian can submit feedback and see it in their own history, then a staff account sees it in triage", async ({
  page,
}) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("link", { name: "Feedback" }).click();
  await expect(page).toHaveURL(/\/dashboard\/feedback$/);

  await page.getByLabel("What is this about?").selectOption("comprehension");
  await page.getByLabel("Could you follow the instructions without extra help?").selectOption("no");
  await page.getByLabel(/Overall, how easy was this to use/).selectOption("2");
  // Unique per run: the admin triage queue lists every family's feedback
  // ever submitted, and a static string would collide with earlier runs
  // against the same persistent test database.
  const message = `The guided-session page did not say what to do after the timer ended. (${Date.now()})`;
  await page.getByLabel("Tell us more").fill(message);
  await page.getByRole("button", { name: "Send feedback" }).click();

  await expect(page.getByText(message)).toBeVisible();

  await loginAsStaff(page, "reviewer@prototype.local", process.env.SEED_REVIEWER_PASSWORD ?? "prototype-reviewer-only-dev-pw");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("link", { name: "Pilot feedback" }).click();
  await expect(page).toHaveURL(/\/admin\/feedback$/);
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText(message)).toBeVisible();
});
