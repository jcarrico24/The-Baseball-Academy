import { prisma } from "@baseball-academy/db";
import { expect, test } from "@playwright/test";
import type { LessonContent } from "../lib/lessons";

// References/design/README.md: the instructor-led chapter player. A fresh
// fixture lesson (not HIT-STANCE-001 itself) so this test's state never
// collides with other specs, same pattern as admin-review.spec.ts. This
// lesson stays DRAFT_NOT_FOR_PUBLICATION for the whole test — a guardian
// should never be able to reach it, only a reviewer previewing it.

const CHAPTER_CONTENT: LessonContent = {
  estimated_minutes: 5,
  equipment: "none",
  environment: "test fixture",
  prerequisites: [],
  objective: "test objective",
  coach_audio_script: "Intro narration. Stance narration.",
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
  chapters: [
    { id: "intro", label: "Intro", narration: "Intro narration." },
    {
      id: "stance",
      label: "Stance",
      narration: "Stance narration.",
      checklist: { title: "Stance", description: "Feet about shoulder-width apart." },
    },
  ],
  instructor: { name: "Placeholder Instructor", title: "Head instructor", isPlaceholder: true },
};

let lessonId: string;
let lessonTitle: string;

test.beforeAll(async () => {
  lessonId = `TEST-E2E-CHAPTERS-${Date.now()}`;
  lessonTitle = `E2E chapter player fixture ${Date.now()}`;
  await prisma.lesson.create({
    data: {
      id: lessonId,
      version: "0.0.1",
      title: lessonTitle,
      track: "HIT",
      skillBand: "Foundation",
      ageBands: ["9-12"],
      content: CHAPTER_CONTENT,
      reviewStatus: "DRAFT_NOT_FOR_PUBLICATION",
    },
  });
});

test.afterAll(async () => {
  await prisma.lesson.deleteMany({ where: { id: lessonId } });
});

test("a reviewer previews the chapter player on a draft lesson, and a guardian cannot reach it at all", async ({ page }) => {
  const email = `guardian-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // A guardian cannot reach the draft lesson directly, chapter player or not.
  await page.goto(`/lessons/${lessonId}`);
  await expect(page.getByText(/not found|404/i)).toBeVisible();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email").fill("reviewer@prototype.local");
  await page.getByLabel("Password").fill(process.env.SEED_REVIEWER_PASSWORD ?? "prototype-reviewer-only-dev-pw");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/admin/lessons/${lessonId}`);
  await expect(page.getByRole("heading", { name: "Lesson player preview" })).toBeVisible();
  await expect(page.getByText(/no recorded instructor video yet/i)).toBeVisible();
  await expect(page.getByText(/placeholder instructor — not a real person/i)).toBeVisible();

  // Chapter nav: starts on Intro, Stance's checklist isn't reached yet.
  await expect(page.getByRole("button", { name: "Intro" })).toHaveAttribute("aria-current", "step");
  const stanceChecklistItem = page.locator("li.chapter-checklist-item", { hasText: "Feet about shoulder-width apart" });
  await expect(stanceChecklistItem).not.toHaveClass(/checked/);

  await page.getByRole("button", { name: "Stance" }).click();
  await expect(page.getByRole("button", { name: "Stance" })).toHaveAttribute("aria-current", "step");
  await expect(stanceChecklistItem).toHaveClass(/checked/);

  // The full transcript is visible without pressing play. (The same text
  // also appears in the "Coach audio script" section above it on this
  // admin page — fine, that's two honest renderings of the same content.)
  await expect(page.getByText("Intro narration. Stance narration.").first()).toBeVisible();
});

test("the chapter player is usable on a small mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/login");
  await page.getByLabel("Email").fill("reviewer@prototype.local");
  await page.getByLabel("Password").fill(process.env.SEED_REVIEWER_PASSWORD ?? "prototype-reviewer-only-dev-pw");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto(`/admin/lessons/${lessonId}`);
  await expect(page.getByRole("button", { name: "Stance" })).toBeVisible();
  await page.getByRole("button", { name: "Stance" }).click();
  await expect(page.getByRole("button", { name: "Stance" })).toHaveAttribute("aria-current", "step");
});
