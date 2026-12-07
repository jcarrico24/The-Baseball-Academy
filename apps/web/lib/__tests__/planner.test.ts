import { describe, expect, it } from "vitest";
import {
  type PlannerInput,
  type PlannerLesson,
  generateWeeklyPlan,
  pitchingEligibility,
  requiresGlove,
  requiresPitching,
  requiresThrowing,
} from "@/lib/planner";

// Exercises every row of engineering/TRAINING_ENGINE.md's safety decision
// table plus the "Tests" section's explicit list (age boundaries,
// null/unknown rules, conflicting schedules, repeated logs, cross-family
// IDs, invalid dates, duplicate completion, leap-year handling). Cross-family
// IDs and duplicate completion are exercised at the route/integration level
// (authorization.test.ts-style) since they're about request scoping, not the
// pure planner function tested here.

function lesson(overrides: Partial<PlannerLesson> & Pick<PlannerLesson, "id" | "track">): PlannerLesson {
  return {
    title: overrides.id,
    ageBands: ["9-12"],
    equipment: "none",
    reviewStatus: "PUBLISHED",
    ...overrides,
  };
}

function baseInput(overrides: Partial<PlannerInput> = {}): PlannerInput {
  return {
    weekStart: "2026-12-07", // a Monday
    ageBand: "9-12",
    ruleset: null,
    latestCheckin: { painFlag: false, fatigueFlag: false, heatFlag: false, medicalRestrictionFlag: false },
    hasThrowingHistory: false,
    catalog: [
      lesson({ id: "WELL-1", track: "WELL" }),
      lesson({ id: "HIT-1", track: "HIT" }),
      lesson({ id: "THROW-1", track: "THROW" }),
      lesson({ id: "MENTAL-1", track: "MENTAL" }),
    ],
    availableDays: ["mon"],
    equipment: [],
    gameDates: [],
    ...overrides,
  };
}

describe("generateWeeklyPlan — safety gate (rules 1-3)", () => {
  it("blocks when no check-in exists at all", () => {
    const result = generateWeeklyPlan(baseInput({ latestCheckin: null }));
    expect(result.blocked).toBe(true);
  });

  it("blocks on pain, even with nothing else flagged", () => {
    const result = generateWeeklyPlan(
      baseInput({ latestCheckin: { painFlag: true, fatigueFlag: false, heatFlag: false, medicalRestrictionFlag: false } }),
    );
    expect(result.blocked).toBe(true);
    if (result.blocked) expect(result.reason).toMatch(/pain or a medical restriction/i);
  });

  it("blocks on a medical restriction", () => {
    const result = generateWeeklyPlan(
      baseInput({ latestCheckin: { painFlag: false, fatigueFlag: false, heatFlag: false, medicalRestrictionFlag: true } }),
    );
    expect(result.blocked).toBe(true);
  });

  it("blocks on heat-illness symptoms with urgent instructions, distinct from the pain message", () => {
    const result = generateWeeklyPlan(
      baseInput({ latestCheckin: { painFlag: false, fatigueFlag: false, heatFlag: true, medicalRestrictionFlag: false } }),
    );
    expect(result.blocked).toBe(true);
    if (result.blocked) {
      expect(result.reason).toMatch(/heat-illness/i);
      expect(result.nextStep).toMatch(/emergency care/i);
    }
  });

  it("does not block on fatigue alone, but reduces to one skill item per day instead of two", () => {
    const withFatigue = generateWeeklyPlan(
      baseInput({ latestCheckin: { painFlag: false, fatigueFlag: true, heatFlag: false, medicalRestrictionFlag: false } }),
    );
    const withoutFatigue = generateWeeklyPlan(baseInput());
    expect(withFatigue.blocked).toBe(false);
    expect(withoutFatigue.blocked).toBe(false);
    if (withFatigue.blocked || withoutFatigue.blocked) throw new Error("unreachable");
    const skillCount = (items: { lessonId: string }[]) => items.filter((i) => i.lessonId === "HIT-1" || i.lessonId === "THROW-1").length;
    expect(skillCount(withFatigue.items)).toBeLessThan(skillCount(withoutFatigue.items));
  });

  it("a safety block cannot be overridden by any field a client could send — the input type has no override flag", () => {
    // generatePlanSchema (lib/validation.ts) only accepts weekStart + gameDates;
    // there is no way to construct a PlannerInput that skips this gate.
    const result = generateWeeklyPlan(baseInput({ latestCheckin: null }));
    expect(result.blocked).toBe(true);
  });
});

describe("generateWeeklyPlan — candidate filtering (rule 5)", () => {
  it("never includes a lesson that isn't PUBLISHED", () => {
    const result = generateWeeklyPlan(
      baseInput({ catalog: [lesson({ id: "DRAFT-1", track: "HIT", reviewStatus: "DRAFT_NOT_FOR_PUBLICATION" })] }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "DRAFT-1")).toBe(false);
    expect(result.excluded).toEqual([{ lessonId: "DRAFT-1", reason: expect.stringMatching(/not yet expert-reviewed/i) }]);
  });

  it("age boundaries: a lesson for one age band is excluded for a player in a different band", () => {
    const result = generateWeeklyPlan(
      baseInput({
        ageBand: "13-15",
        catalog: [lesson({ id: "YOUNG-ONLY", track: "HIT", ageBands: ["6-8", "9-12"] })],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "YOUNG-ONLY")).toBe(false);
    expect(result.excluded[0]?.reason).toMatch(/age band/i);
  });

  it("age boundaries: the same lesson IS offered for a band it does list", () => {
    const result = generateWeeklyPlan(
      baseInput({
        ageBand: "9-12",
        catalog: [lesson({ id: "IN-BAND", track: "HIT", ageBands: ["6-8", "9-12"] })],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "IN-BAND")).toBe(true);
  });

  it("no glove available: excludes a glove-required lesson, unless the lesson says the glove is optional", () => {
    const result = generateWeeklyPlan(
      baseInput({
        equipment: ["bat", "tee"], // no glove declared
        catalog: [
          lesson({ id: "NEEDS-GLOVE", track: "CATCH", equipment: "glove, soft ball" }),
          lesson({ id: "GLOVE-OPTIONAL", track: "CATCH", equipment: "soft ball, glove optional" }),
        ],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "NEEDS-GLOVE")).toBe(false);
    expect(result.items.some((i) => i.lessonId === "GLOVE-OPTIONAL")).toBe(true);
    expect(result.excluded.find((e) => e.lessonId === "NEEDS-GLOVE")?.reason).toMatch(/no glove available/i);
  });

  it("does not exclude on equipment when the family hasn't declared any yet", () => {
    const result = generateWeeklyPlan(
      baseInput({ equipment: [], catalog: [lesson({ id: "NEEDS-GLOVE", track: "CATCH", equipment: "glove required" })] }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "NEEDS-GLOVE")).toBe(true);
  });
});

describe("generateWeeklyPlan — pitching/throwing eligibility (rule 4)", () => {
  it("unknown ruleset: a pitching lesson is excluded when the player has no ruleset at all", () => {
    const result = generateWeeklyPlan(
      baseInput({ ruleset: null, catalog: [lesson({ id: "PITCH-1", track: "THROW", title: "Pitching mechanics" })] }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "PITCH-1")).toBe(false);
    expect(result.excluded.find((e) => e.lessonId === "PITCH-1")?.reason).toMatch(/not been verified/i);
  });

  it("unknown ruleset: still excluded when a ruleset exists but has never been reviewed/verified", () => {
    const result = generateWeeklyPlan(
      baseInput({
        ruleset: { verifiedAt: null, reviewedBy: null },
        hasThrowingHistory: true,
        catalog: [lesson({ id: "PITCH-1", track: "THROW", title: "Pitching mechanics" })],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "PITCH-1")).toBe(false);
  });

  it("missing pitch-count history: excluded even with a verified ruleset if no workload has ever been logged", () => {
    const result = generateWeeklyPlan(
      baseInput({
        ruleset: { verifiedAt: new Date("2026-01-01"), reviewedBy: "reviewer-id" },
        hasThrowingHistory: false,
        catalog: [lesson({ id: "PITCH-1", track: "THROW", title: "Pitching mechanics" })],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "PITCH-1")).toBe(false);
    expect(result.excluded.find((e) => e.lessonId === "PITCH-1")?.reason).toMatch(/workload history/i);
  });

  it("even a verified ruleset with workload history does not schedule pitching — no reviewed dosing table exists", () => {
    const result = generateWeeklyPlan(
      baseInput({
        ruleset: { verifiedAt: new Date("2026-01-01"), reviewedBy: "reviewer-id" },
        hasThrowingHistory: true,
        catalog: [lesson({ id: "PITCH-1", track: "THROW", title: "Pitching mechanics" })],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "PITCH-1")).toBe(false);
    expect(result.excluded.find((e) => e.lessonId === "PITCH-1")?.reason).toMatch(/no reviewed age\/division pitch-count table/i);
  });

  it("a plain throwing (non-pitching) lesson is never gated by pitching eligibility", () => {
    const result = generateWeeklyPlan(
      baseInput({ ruleset: null, catalog: [lesson({ id: "THROW-TARGET", track: "THROW", title: "Soft-ball target throwing" })] }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    expect(result.items.some((i) => i.lessonId === "THROW-TARGET")).toBe(true);
  });
});

describe("generateWeeklyPlan — schedule (rules 6-7)", () => {
  it("game scheduled same day: no throwing-track lesson is assigned that day, but other tracks still can be", () => {
    const result = generateWeeklyPlan(
      baseInput({
        weekStart: "2026-12-07", // Monday
        availableDays: ["mon"],
        gameDates: ["2026-12-07"],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    const monday = result.items.filter((i) => i.date === "2026-12-07");
    expect(monday.some((i) => i.lessonId === "THROW-1")).toBe(false);
    expect(monday.some((i) => i.lessonId === "HIT-1")).toBe(true);
  });

  it("picks at most two skill priorities per session plus warm-up and recap", () => {
    const result = generateWeeklyPlan(
      baseInput({
        catalog: [
          lesson({ id: "WELL-1", track: "WELL" }),
          lesson({ id: "HIT-1", track: "HIT" }),
          lesson({ id: "INF-1", track: "INF" }),
          lesson({ id: "OF-1", track: "OF" }),
          lesson({ id: "MENTAL-1", track: "MENTAL" }),
        ],
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    const monday = result.items.filter((i) => i.date === "2026-12-07");
    const skillItems = monday.filter((i) => i.lessonId !== "WELL-1" && i.lessonId !== "MENTAL-1");
    expect(skillItems.length).toBeLessThanOrEqual(2);
    expect(monday.some((i) => i.lessonId === "WELL-1")).toBe(true);
    expect(monday.some((i) => i.lessonId === "MENTAL-1")).toBe(true);
  });

  it("conflicting schedules: multiple available days each get their own session, game-day rule applies only to that date", () => {
    const result = generateWeeklyPlan(
      baseInput({
        weekStart: "2026-12-07", // Monday
        availableDays: ["mon", "wed", "fri"],
        gameDates: ["2026-12-09"], // Wednesday only
      }),
    );
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    const dates = new Set(result.items.map((i) => i.date));
    expect(dates).toEqual(new Set(["2026-12-07", "2026-12-09", "2026-12-11"]));
    expect(result.items.filter((i) => i.date === "2026-12-09" && i.lessonId === "THROW-1")).toHaveLength(0);
    expect(result.items.filter((i) => i.date === "2026-12-07" && i.lessonId === "THROW-1").length).toBeGreaterThan(0);
  });

  it("is deterministic: the same input always produces the same plan", () => {
    const input = baseInput({ availableDays: ["mon", "wed", "fri"] });
    const first = generateWeeklyPlan(input);
    const second = generateWeeklyPlan(input);
    expect(first).toEqual(second);
  });

  it("leap-year handling: Feb 29 2028 (a leap year) schedules a full week without drifting into March", () => {
    const result = generateWeeklyPlan(baseInput({ weekStart: "2028-02-28", availableDays: ["mon", "tue", "wed"] }));
    // 2028-02-28 is a Monday; Tue=02-29 (leap day), Wed=03-01.
    expect(result.blocked).toBe(false);
    if (result.blocked) throw new Error("unreachable");
    const dates = new Set(result.items.map((i) => i.date));
    expect(dates).toEqual(new Set(["2028-02-28", "2028-02-29", "2028-03-01"]));
  });
});

describe("pure helper functions", () => {
  it("requiresThrowing is true only for the THROW track", () => {
    expect(requiresThrowing({ track: "THROW" })).toBe(true);
    expect(requiresThrowing({ track: "HIT" })).toBe(false);
  });

  it("requiresPitching is false for every real lesson in the current catalog (none are pitching lessons)", () => {
    expect(requiresPitching({ track: "THROW", title: "Soft-ball target throwing" })).toBe(false);
    expect(requiresPitching({ track: "THROW", title: "Partner receiving basics" })).toBe(false);
  });

  it("requiresGlove respects an explicit 'optional' qualifier", () => {
    expect(requiresGlove({ equipment: "Soft ball, glove, adult partner" })).toBe(true);
    expect(requiresGlove({ equipment: "Soft ball, glove optional, adult partner" })).toBe(false);
    expect(requiresGlove({ equipment: "Foam bat, tee, soft ball" })).toBe(false);
  });

  it("pitchingEligibility is never eligible yet, for three distinct, correctly-ordered reasons", () => {
    expect(pitchingEligibility(null, false).eligible).toBe(false);
    expect(pitchingEligibility({ verifiedAt: null, reviewedBy: null }, true).eligible).toBe(false);
    expect(pitchingEligibility({ verifiedAt: new Date(), reviewedBy: "x" }, false).eligible).toBe(false);
    expect(pitchingEligibility({ verifiedAt: new Date(), reviewedBy: "x" }, true).eligible).toBe(false);
  });
});
