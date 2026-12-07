import { prisma } from "@baseball-academy/db";
import { expect, test } from "@playwright/test";
import type { LessonContent } from "../lib/lessons";

// Relies on packages/db/seed.ts (run by pretest:e2e) having created the
// admin@prototype.local / reviewer@prototype.local staff accounts. The
// lesson itself is a fresh fixture created here (not a seeded one) so this
// test's publish/retire actions can never leak a status change into a
// lesson another e2e spec (curriculum-viewer.spec.ts) asserts on.

const MINIMAL_CONTENT: LessonContent = {
  estimated_minutes: 5,
  equipment: "none",
  environment: "test fixture",
  prerequisites: [],
  objective: "test objective",
  coach_audio_script: "test coach script",
  parent_instructions: "test parent instructions",
  coaching_cues: ["cue"],
  setup: "none",
  steps: ["step"],
  measurement: "n/a",
  easier: "n/a",
  harder: "n/a",
  stop_conditions: "n/a",
  rep_dose: "n/a",
  evidence_refs: [],
  video_asset_id: null,
  video_status: "none",
  medical_claims: "none",
  rights_status: "test fixture",
};

let lessonId: string;
let lessonTitle: string;

test.beforeAll(async () => {
  lessonId = `TEST-E2E-${Date.now()}`;
  lessonTitle = `E2E review fixture ${Date.now()}`;
  await prisma.lesson.create({
    data: {
      id: lessonId,
      version: "0.0.1",
      title: lessonTitle,
      track: "IQ",
      skillBand: "Foundation",
      ageBands: ["9-12"],
      content: MINIMAL_CONTENT,
      reviewStatus: "DRAFT_NOT_FOR_PUBLICATION",
    },
  });
});

test.afterAll(async () => {
  await prisma.lessonReview.deleteMany({ where: { lessonId } });
  await prisma.lesson.deleteMany({ where: { id: lessonId } });
});

async function loginAsStaff(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("a reviewer approves a draft, then an admin publishes it and retires it", async ({ page }) => {
  await loginAsStaff(page, "reviewer@prototype.local", process.env.SEED_REVIEWER_PASSWORD ?? "prototype-reviewer-only-dev-pw");

  await page.getByRole("link", { name: "Lesson review queue" }).click();
  await page.getByRole("link", { name: lessonTitle }).click();
  await expect(page.getByText(`${lessonId} · v0.0.1 · DRAFT_NOT_FOR_PUBLICATION`)).toBeVisible();

  await page.getByLabel("Action").selectOption({ label: "Approve — expert reviewed" });
  await page.getByLabel(/Your qualification/).fill("USSSA-certified coach, 8 years");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(page.getByText(`${lessonId} · v0.0.1 · EXPERT_REVIEWED`)).toBeVisible();

  // A reviewer has no "publish" option at all — the select only ever offers
  // what the publication gate allows for this role and status.
  const options = await page.getByLabel("Action").locator("option").allTextContents();
  expect(options.some((label) => label.includes("published"))).toBe(false);

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await loginAsStaff(page, "admin@prototype.local", process.env.SEED_ADMIN_PASSWORD ?? "prototype-admin-only-dev-pw");
  await page.goto(`/admin/lessons/${lessonId}`);

  await page.getByLabel("Action").selectOption({ label: "Approve — published" });
  await page.getByLabel(/Your qualification/).fill("program director");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(page.getByText(`${lessonId} · v0.0.2 · PUBLISHED`)).toBeVisible();

  await page.getByLabel("Action").selectOption({ label: "Retire — retired" });
  await page.getByLabel(/Your qualification/).fill("program director");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(page.getByText(`${lessonId} · v0.0.2 · RETIRED`)).toBeVisible();

  // Retired is terminal — no further action is offered.
  await expect(page.getByText(/No review action is available/)).toBeVisible();
});
