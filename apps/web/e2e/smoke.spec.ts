import { expect, test } from "@playwright/test";

test("landing page loads, shows the prototype notice, and the API health check reports a reachable database", async ({
  page,
  request,
  baseURL,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Baseball Academy" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText(/private mvp prototype/i);

  const health = await request.get(`${baseURL}/api/health`);
  expect(health.ok()).toBeTruthy();
  const body = await health.json();
  expect(body).toMatchObject({ status: "ok", database: "reachable" });
});

test("is usable on a small mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Baseball Academy" })).toBeVisible();
});
