import { LESSON_REVIEW_STATUSES, type LessonReviewStatus } from "@/lib/lessons";

// M5 — the publication gate. product/SCREENS_AND_FLOWS.md screen 12 calls
// for "reviewer approvals, publishing gate, version history." This is a
// pure, table-driven decision function (same shape as lib/planner.ts's
// generateWeeklyPlan) so the whole transition matrix is unit-testable
// without a database, and the route below only has to apply its verdict.

export const REVIEW_OUTCOMES = ["approved", "changes_requested", "rejected", "retired"] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

export type StaffRole = "admin" | "reviewer";

interface TransitionEdge {
  from: LessonReviewStatus;
  to: LessonReviewStatus;
  // "reviewer" means reviewer-or-admin may do it; "admin" means admin only.
  requiredRole: StaffRole;
  allowedOutcomes: readonly ReviewOutcome[];
}

// The publication gate, spelled out as data: a reviewer can move a draft
// forward (or send reviewed/draft content back for changes), but only an
// admin can make something PUBLISHED or pull it down to RETIRED — publishing
// and un-publishing are treated as a different, higher-stakes action than
// evaluating evidence.
const TRANSITIONS: TransitionEdge[] = [
  { from: "DRAFT_NOT_FOR_PUBLICATION", to: "EXPERT_REVIEWED", requiredRole: "reviewer", allowedOutcomes: ["approved"] },
  { from: "EXPERT_REVIEWED", to: "DRAFT_NOT_FOR_PUBLICATION", requiredRole: "reviewer", allowedOutcomes: ["changes_requested", "rejected"] },
  { from: "EXPERT_REVIEWED", to: "PUBLISHED", requiredRole: "admin", allowedOutcomes: ["approved"] },
  { from: "DRAFT_NOT_FOR_PUBLICATION", to: "RETIRED", requiredRole: "admin", allowedOutcomes: ["retired"] },
  { from: "EXPERT_REVIEWED", to: "RETIRED", requiredRole: "admin", allowedOutcomes: ["retired"] },
  { from: "PUBLISHED", to: "RETIRED", requiredRole: "admin", allowedOutcomes: ["retired"] },
];

export interface EvaluateTransitionInput {
  currentStatus: LessonReviewStatus;
  requestedStatus: LessonReviewStatus;
  outcome: ReviewOutcome;
  actorRole: StaffRole;
}

export type TransitionResult =
  | { allowed: true }
  | { allowed: false; code: "FORBIDDEN" | "CONFLICT" | "VALIDATION_ERROR"; reason: string };

function roleSatisfies(actorRole: StaffRole, requiredRole: StaffRole): boolean {
  return requiredRole === "reviewer" ? true : actorRole === "admin";
}

export function evaluateTransition(input: EvaluateTransitionInput): TransitionResult {
  // RETIRED is terminal — no further review, comment, or transition applies
  // to a lesson once it's pulled down, published version bumps included.
  if (input.currentStatus === "RETIRED") {
    return { allowed: false, code: "CONFLICT", reason: "A retired lesson cannot be reviewed or changed further." };
  }

  // Leaving the status unchanged records a comment-only review (e.g. "needs
  // more evidence, stays a draft for now") — any staff role may do this, but
  // it can't be paired with "approved": an approval has to move something
  // forward, or it isn't actually an approval of anything.
  if (input.requestedStatus === input.currentStatus) {
    if (input.outcome === "approved") {
      return {
        allowed: false,
        code: "VALIDATION_ERROR",
        reason: "An approved review must move the lesson to its next status, not leave it unchanged.",
      };
    }
    return { allowed: true };
  }

  const edge = TRANSITIONS.find((candidate) => candidate.from === input.currentStatus && candidate.to === input.requestedStatus);
  if (!edge) {
    return {
      allowed: false,
      code: "CONFLICT",
      reason: `A lesson cannot move from ${input.currentStatus} to ${input.requestedStatus}.`,
    };
  }
  if (!roleSatisfies(input.actorRole, edge.requiredRole)) {
    return {
      allowed: false,
      code: "FORBIDDEN",
      reason: edge.requiredRole === "admin" ? "Only an admin account can do this." : "Staff access required.",
    };
  }
  if (!edge.allowedOutcomes.includes(input.outcome)) {
    return {
      allowed: false,
      code: "VALIDATION_ERROR",
      reason: `Moving to ${input.requestedStatus} requires outcome ${edge.allowedOutcomes.join(" or ")}.`,
    };
  }
  return { allowed: true };
}

// Every (requestedStatus, outcome) pair this status/role combination is
// actually allowed to submit — brute-forced over evaluateTransition itself
// (16 combinations) rather than re-deriving the rule, so the admin UI's
// choices can never drift out of sync with what the route will accept.
export function availableActions(currentStatus: LessonReviewStatus, actorRole: StaffRole): EvaluateTransitionInput[] {
  const actions: EvaluateTransitionInput[] = [];
  for (const requestedStatus of LESSON_REVIEW_STATUSES) {
    for (const outcome of REVIEW_OUTCOMES) {
      const candidate: EvaluateTransitionInput = { currentStatus, requestedStatus, outcome, actorRole };
      if (evaluateTransition(candidate).allowed) actions.push(candidate);
    }
  }
  return actions;
}

// Minimal version history: the lesson's `version` field is bumped only when
// new content actually goes live (a transition to PUBLISHED), so it reads as
// "which reviewed revision is currently published," not a counter of every
// comment. Tolerates a non-numeric trailing segment rather than throwing —
// the seeded "0.0.1"-style versions always parse, but this never blocks a
// publish over a version string it doesn't recognize.
export function bumpVersion(version: string): string {
  const parts = version.split(".");
  const last = parts.at(-1);
  const next = Number(last);
  if (last === undefined || !Number.isInteger(next)) return `${version}+1`;
  parts[parts.length - 1] = String(next + 1);
  return parts.join(".");
}
