import { describe, expect, it } from "vitest";
import { type CompletedSession, PARTICIPATION_DISCLAIMER, summarizeProgress } from "@/lib/progress";

function session(overrides: Partial<CompletedSession> & Pick<CompletedSession, "completedAt">): CompletedSession {
  return {
    lessonId: "LESSON-1",
    lessonTitle: "Lesson one",
    track: "WELL",
    outcome: {},
    ...overrides,
  };
}

describe("summarizeProgress", () => {
  // "now" is always a Monday (2026-12-07) so week boundaries in assertions
  // below are easy to reason about.
  const now = new Date("2026-12-07T12:00:00.000Z");

  it("always includes the participation-only disclaimer", () => {
    expect(summarizeProgress([], now).disclaimer).toBe(PARTICIPATION_DISCLAIMER);
  });

  it("returns weeksBack weeks, oldest first, ending on the current week's Monday", () => {
    const summary = summarizeProgress([], now, 3);
    expect(summary.weeklyCounts).toEqual([
      { weekStart: "2026-11-23", completedCount: 0 },
      { weekStart: "2026-11-30", completedCount: 0 },
      { weekStart: "2026-12-07", completedCount: 0 },
    ]);
  });

  it("buckets a session into the Monday-aligned week it fell in, regardless of weekday", () => {
    const summary = summarizeProgress(
      [session({ completedAt: new Date("2026-12-10T08:00:00.000Z") })], // a Thursday
      now,
      1,
    );
    expect(summary.weeklyCounts).toEqual([{ weekStart: "2026-12-07", completedCount: 1 }]);
  });

  it("drops a session older than weeksBack without throwing", () => {
    const summary = summarizeProgress([session({ completedAt: new Date("2020-01-01T00:00:00.000Z") })], now, 2);
    expect(summary.weeklyCounts.every((week) => week.completedCount === 0)).toBe(true);
  });

  it("counts multiple sessions in the same week", () => {
    const summary = summarizeProgress(
      [
        session({ completedAt: new Date("2026-12-07T08:00:00.000Z") }),
        session({ completedAt: new Date("2026-12-09T08:00:00.000Z") }),
      ],
      now,
      1,
    );
    expect(summary.weeklyCounts[0].completedCount).toBe(2);
  });

  it("aggregates practiced lessons by lessonId with a count and last-completed date", () => {
    const summary = summarizeProgress(
      [
        session({ lessonId: "A", lessonTitle: "Lesson A", completedAt: new Date("2026-11-30T08:00:00.000Z") }),
        session({ lessonId: "A", lessonTitle: "Lesson A", completedAt: new Date("2026-12-07T08:00:00.000Z") }),
        session({ lessonId: "B", lessonTitle: "Lesson B", completedAt: new Date("2026-12-01T08:00:00.000Z") }),
      ],
      now,
    );
    expect(summary.practicedLessons).toHaveLength(2);
    const lessonA = summary.practicedLessons.find((item) => item.lessonId === "A");
    expect(lessonA?.timesCompleted).toBe(2);
    expect(lessonA?.lastCompletedAt).toBe(new Date("2026-12-07T08:00:00.000Z").toISOString());
  });

  it("sorts practiced lessons by most recently practiced first", () => {
    const summary = summarizeProgress(
      [
        session({ lessonId: "OLD", completedAt: new Date("2026-11-01T08:00:00.000Z") }),
        session({ lessonId: "NEW", completedAt: new Date("2026-12-01T08:00:00.000Z") }),
      ],
      now,
    );
    expect(summary.practicedLessons.map((item) => item.lessonId)).toEqual(["NEW", "OLD"]);
  });

  it("caps recentResults at 10, newest first", () => {
    const sessions = Array.from({ length: 15 }, (_, index) =>
      session({ lessonId: `L-${index}`, completedAt: new Date(Date.UTC(2026, 10, 1 + index)) }),
    );
    const summary = summarizeProgress(sessions, now);
    expect(summary.recentResults).toHaveLength(10);
    expect(summary.recentResults[0].lessonId).toBe("L-14");
  });

  it("pulls oneThingLearned and countsOrObservations out of outcome as notes, tolerating missing fields", () => {
    const summary = summarizeProgress(
      [
        session({
          completedAt: new Date("2026-12-01T08:00:00.000Z"),
          outcome: { oneThingLearned: "how to field a grounder", countsOrObservations: "8 of 10 clean fields" },
        }),
        session({ completedAt: new Date("2026-12-02T08:00:00.000Z"), outcome: {} }),
      ],
      now,
    );
    expect(summary.recentResults[0].oneThingLearned).toBeNull();
    expect(summary.recentResults[0].notes).toBeNull();
    expect(summary.recentResults[1].oneThingLearned).toBe("how to field a grounder");
    expect(summary.recentResults[1].notes).toBe("8 of 10 clean fields");
  });

  it("ignores a non-string or blank outcome field rather than surfacing it as a note", () => {
    const summary = summarizeProgress(
      [
        session({
          completedAt: new Date("2026-12-01T08:00:00.000Z"),
          outcome: { oneThingLearned: 42, countsOrObservations: "   " },
        }),
      ],
      now,
    );
    expect(summary.recentResults[0].oneThingLearned).toBeNull();
    expect(summary.recentResults[0].notes).toBeNull();
  });

  it("is a pure function of its inputs — same sessions and now always produce the same summary", () => {
    const sessions = [session({ completedAt: new Date("2026-12-07T08:00:00.000Z") })];
    expect(summarizeProgress(sessions, now)).toEqual(summarizeProgress(sessions, now));
  });
});
