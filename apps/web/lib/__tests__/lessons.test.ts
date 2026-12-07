import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LessonContentSchema } from "@/lib/lessons";

// Guards the contract between curriculum/lessons.json (what packages/db/seed.ts
// imports) and the LessonContentSchema the API routes parse it with — if the
// curriculum file's shape ever drifts, this fails loudly instead of the seed
// or a lesson page silently breaking.
describe("curriculum/lessons.json", () => {
  it("every entry is a draft and matches LessonContentSchema", async () => {
    const raw = await readFile(path.join(process.cwd(), "../../curriculum/lessons.json"), "utf-8");
    const lessons = JSON.parse(raw) as Array<Record<string, unknown>>;

    expect(lessons.length).toBe(13);

    for (const lesson of lessons) {
      expect(lesson.review_status).toBe("DRAFT_NOT_FOR_PUBLICATION");
      const { id, version, title, track, skill_band, age_bands, review_status, ...content } = lesson;
      void id;
      void version;
      void title;
      void track;
      void skill_band;
      void age_bands;
      void review_status;
      const result = LessonContentSchema.safeParse(content);
      expect(result.success, `lesson ${String(lesson.id)}: ${JSON.stringify(result.success ? null : result.error.issues)}`).toBe(
        true,
      );
    }
  });

  // The instructor-led chapter player (references/design/README.md) is
  // optional on LessonContentSchema — every other lesson still omits it.
  // HIT-STANCE-001 is the one lesson that sets it, so this guards the
  // shape LessonChapterPlayer actually renders against: a chapter list
  // with at least one checklist entry, and a placeholder (never a real)
  // instructor record.
  it("HIT-STANCE-001 defines chapters and a placeholder instructor for the chapter player", async () => {
    const raw = await readFile(path.join(process.cwd(), "../../curriculum/lessons.json"), "utf-8");
    const lessons = JSON.parse(raw) as Array<Record<string, unknown>>;
    const stance = lessons.find((lesson) => lesson.id === "HIT-STANCE-001");
    expect(stance).toBeDefined();

    const { id, version, title, track, skill_band, age_bands, review_status, ...content } = stance!;
    void id;
    void version;
    void title;
    void track;
    void skill_band;
    void age_bands;
    void review_status;

    const parsed = LessonContentSchema.parse(content);
    expect(parsed.chapters?.length).toBeGreaterThan(0);
    expect(parsed.chapters?.some((chapter) => chapter.checklist)).toBe(true);
    expect(parsed.instructor?.isPlaceholder).toBe(true);
  });
});
