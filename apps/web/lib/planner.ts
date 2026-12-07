import { type Weekday, dateForWeekday } from "@/lib/dates";

// Implements engineering/TRAINING_ENGINE.md's "Non-negotiable ordering" and
// decision table as a pure, deterministic function: same inputs always
// produce the same plan, and the only way to change the outcome is to change
// a resolved input (a new check-in, a new ruleset review, etc.) — never a
// request-time flag. There is nothing here a child or a UI state could pass
// to override a safety block; the route that calls this only ever forwards
// `{ weekStart }` (see app/api/v1/players/[id]/plans/generate/route.ts).

export interface PlannerLesson {
  id: string;
  title: string;
  track: string;
  ageBands: string[];
  equipment: string;
  reviewStatus: string;
}

export interface SafetyCheckinInput {
  painFlag: boolean;
  fatigueFlag: boolean;
  heatFlag: boolean;
  medicalRestrictionFlag: boolean;
}

export interface RulesetInput {
  verifiedAt: Date | null;
  reviewedBy: string | null;
}

export interface PlannerInput {
  weekStart: string;
  ageBand: string;
  ruleset: RulesetInput | null;
  latestCheckin: SafetyCheckinInput | null;
  hasThrowingHistory: boolean;
  catalog: PlannerLesson[];
  availableDays: Weekday[];
  equipment: string[];
  gameDates: string[];
}

export interface PlannerItem {
  date: string;
  lessonId: string;
}

export interface PlannerExclusion {
  lessonId: string;
  reason: string;
}

export type PlannerResult =
  | { blocked: true; reason: string; nextStep: string }
  | { blocked: false; items: PlannerItem[]; excluded: PlannerExclusion[] };

// None of the 12 curriculum lessons (or the M2 demo lesson) are pitching
// lessons — the catalog only has general throwing drills (track "THROW").
// This stays a real, independently-testable gate rather than a no-op so a
// future pitching lesson is excluded by default the moment it's added,
// without this file needing to change.
export function requiresPitching(lesson: Pick<PlannerLesson, "track" | "title">): boolean {
  return lesson.track === "THROW" && /pitch/i.test(lesson.title);
}

export function requiresThrowing(lesson: Pick<PlannerLesson, "track">): boolean {
  return lesson.track === "THROW";
}

// A lesson "requires a glove" if its equipment text names one without
// calling it optional (THROW-CATCH-002's "glove optional" does not).
export function requiresGlove(lesson: Pick<PlannerLesson, "equipment">): boolean {
  return /glove/i.test(lesson.equipment) && !/glove\s+optional|optional[^.]*glove/i.test(lesson.equipment);
}

interface PitchingEligibility {
  eligible: boolean;
  reason: string;
}

// Deliberately *always* false right now: TRAINING_ENGINE.md rule 4 requires
// "only apply reviewed, current official age/division-specific rules", and
// no reviewed pitch-count/rest table has been entered anywhere in this
// codebase (references/EVIDENCE_AND_REVIEW_REGISTER.md is explicit that
// doing so needs a real review pass first). The three branches below are
// kept distinct — not collapsed into one "always false" — because
// TRAINING_ENGINE.md's decision table lists "unknown ruleset" and "missing
// pitch-count history" as separate, separately-testable rows, and because
// this is where a real dosing table would plug in once reviewed.
export function pitchingEligibility(ruleset: RulesetInput | null, hasThrowingHistory: boolean): PitchingEligibility {
  if (!ruleset || !ruleset.verifiedAt || !ruleset.reviewedBy) {
    return {
      eligible: false,
      reason: "Pitching eligibility unknown: this player's ruleset has not been verified by a reviewer yet.",
    };
  }
  if (!hasThrowingHistory) {
    return {
      eligible: false,
      reason: "Pitching eligibility unknown: no throwing workload history has been logged for this player yet.",
    };
  }
  return {
    eligible: false,
    reason:
      "Pitching eligibility unknown: this ruleset is verified, but no reviewed age/division pitch-count table has been entered for it yet.",
  };
}

function ageBandCompatible(lesson: PlannerLesson, ageBand: string): boolean {
  return lesson.ageBands.includes(ageBand);
}

function equipmentCompatible(lesson: PlannerLesson, equipment: string[]): boolean {
  if (!requiresGlove(lesson)) return true;
  if (equipment.length === 0) return true; // nothing declared yet — don't block by default
  return equipment.some((item) => /glove/i.test(item));
}

export function generateWeeklyPlan(input: PlannerInput): PlannerResult {
  // --- Step 1: non-negotiable safety gate (TRAINING_ENGINE.md rules 1-3) ---
  if (!input.latestCheckin) {
    return {
      blocked: true,
      reason: "A safety check-in is required before a plan can be generated.",
      nextStep: "Complete today's safety check-in (pain, fatigue, heat, any medical restriction) for this player, then generate the plan again.",
    };
  }
  if (input.latestCheckin.painFlag || input.latestCheckin.medicalRestrictionFlag) {
    return {
      blocked: true,
      reason: "This player's most recent safety check-in flagged pain or a medical restriction.",
      nextStep: "Stop the affected activity; a qualified professional should evaluate the player before training resumes.",
    };
  }
  if (input.latestCheckin.heatFlag) {
    return {
      blocked: true,
      reason: "This player's most recent safety check-in flagged possible heat-illness symptoms.",
      nextStep:
        "Stop training now, move to a cool shaded place, and hydrate. Symptoms that are severe or do not improve quickly need emergency care.",
    };
  }

  // --- Step 2: candidate catalog, with every exclusion reason recorded ---
  const excluded: PlannerExclusion[] = [];
  const candidates: PlannerLesson[] = [];

  for (const lesson of input.catalog) {
    if (lesson.reviewStatus !== "PUBLISHED") {
      excluded.push({ lessonId: lesson.id, reason: "not yet expert-reviewed and published" });
      continue;
    }
    if (!ageBandCompatible(lesson, input.ageBand)) {
      excluded.push({ lessonId: lesson.id, reason: "not available for this player's age band" });
      continue;
    }
    if (requiresPitching(lesson)) {
      const eligibility = pitchingEligibility(input.ruleset, input.hasThrowingHistory);
      if (!eligibility.eligible) {
        excluded.push({ lessonId: lesson.id, reason: eligibility.reason });
        continue;
      }
    }
    if (!equipmentCompatible(lesson, input.equipment)) {
      excluded.push({
        lessonId: lesson.id,
        reason: "No glove available for this family; offering a compatible soft-ball/no-glove lesson instead.",
      });
      continue;
    }
    candidates.push(lesson);
  }

  // --- Step 3: compose short sessions (TRAINING_ENGINE.md rules 5-7) ---
  const warmups = candidates.filter((l) => l.track === "WELL");
  const recaps = candidates.filter((l) => l.track === "MENTAL");
  const skills = candidates.filter((l) => l.track !== "WELL" && l.track !== "MENTAL");
  const maxSkillsPerDay = input.latestCheckin.fatigueFlag ? 1 : 2; // fatigue -> reduce, never increase

  const items: PlannerItem[] = [];
  let skillPointer = 0;
  const seenDates = new Set<string>();

  for (const weekday of input.availableDays) {
    const date = dateForWeekday(input.weekStart, weekday);
    if (seenDates.has(date)) continue; // a duplicated weekday in preferences shouldn't double-book a day
    seenDates.add(date);

    const isGameDay = input.gameDates.includes(date);
    // "avoid hard workouts on game days": the closest proxy this catalog has
    // to workout intensity is the throwing track, so that's what steps aside
    // on a game day — everything else (warm-up, knowledge, recap) still can.
    const daySkills = isGameDay ? skills.filter((l) => !requiresThrowing(l)) : skills;

    if (warmups.length > 0) items.push({ date, lessonId: warmups[0]!.id });
    for (let i = 0; i < maxSkillsPerDay && daySkills.length > 0; i++) {
      items.push({ date, lessonId: daySkills[(skillPointer + i) % daySkills.length]!.id });
    }
    skillPointer += maxSkillsPerDay;
    if (recaps.length > 0) items.push({ date, lessonId: recaps[0]!.id });
  }

  return { blocked: false, items, excluded };
}
