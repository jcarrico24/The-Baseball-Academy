import { describe, expect, it } from "vitest";
import { type EvaluateTransitionInput, availableActions, bumpVersion, evaluateTransition } from "@/lib/publication";

function input(overrides: Partial<EvaluateTransitionInput> = {}): EvaluateTransitionInput {
  return {
    currentStatus: "DRAFT_NOT_FOR_PUBLICATION",
    requestedStatus: "EXPERT_REVIEWED",
    outcome: "approved",
    actorRole: "reviewer",
    ...overrides,
  };
}

describe("evaluateTransition — the publication gate", () => {
  it("a reviewer can approve a draft into EXPERT_REVIEWED", () => {
    expect(evaluateTransition(input())).toEqual({ allowed: true });
  });

  it("an admin can also approve a draft into EXPERT_REVIEWED (admin can do everything a reviewer can)", () => {
    expect(evaluateTransition(input({ actorRole: "admin" }))).toEqual({ allowed: true });
  });

  it("approving a draft requires outcome 'approved'", () => {
    const result = evaluateTransition(input({ outcome: "changes_requested" }));
    expect(result).toMatchObject({ allowed: false, code: "VALIDATION_ERROR" });
  });

  it("a reviewer cannot publish — only an admin can", () => {
    const result = evaluateTransition({
      currentStatus: "EXPERT_REVIEWED",
      requestedStatus: "PUBLISHED",
      outcome: "approved",
      actorRole: "reviewer",
    });
    expect(result).toMatchObject({ allowed: false, code: "FORBIDDEN" });
  });

  it("an admin can publish an EXPERT_REVIEWED lesson", () => {
    const result = evaluateTransition({
      currentStatus: "EXPERT_REVIEWED",
      requestedStatus: "PUBLISHED",
      outcome: "approved",
      actorRole: "admin",
    });
    expect(result).toEqual({ allowed: true });
  });

  it("cannot publish straight from DRAFT_NOT_FOR_PUBLICATION, even as admin", () => {
    const result = evaluateTransition({
      currentStatus: "DRAFT_NOT_FOR_PUBLICATION",
      requestedStatus: "PUBLISHED",
      outcome: "approved",
      actorRole: "admin",
    });
    expect(result).toMatchObject({ allowed: false, code: "CONFLICT" });
  });

  it("a reviewer can send EXPERT_REVIEWED content back to draft with changes_requested or rejected", () => {
    for (const outcome of ["changes_requested", "rejected"] as const) {
      const result = evaluateTransition({
        currentStatus: "EXPERT_REVIEWED",
        requestedStatus: "DRAFT_NOT_FOR_PUBLICATION",
        outcome,
        actorRole: "reviewer",
      });
      expect(result).toEqual({ allowed: true });
    }
  });

  it("only an admin can retire a lesson, from any non-retired status", () => {
    for (const currentStatus of ["DRAFT_NOT_FOR_PUBLICATION", "EXPERT_REVIEWED", "PUBLISHED"] as const) {
      const asReviewer = evaluateTransition({ currentStatus, requestedStatus: "RETIRED", outcome: "retired", actorRole: "reviewer" });
      expect(asReviewer).toMatchObject({ allowed: false, code: "FORBIDDEN" });

      const asAdmin = evaluateTransition({ currentStatus, requestedStatus: "RETIRED", outcome: "retired", actorRole: "admin" });
      expect(asAdmin).toEqual({ allowed: true });
    }
  });

  it("retiring requires outcome 'retired'", () => {
    const result = evaluateTransition({
      currentStatus: "PUBLISHED",
      requestedStatus: "RETIRED",
      outcome: "approved",
      actorRole: "admin",
    });
    expect(result).toMatchObject({ allowed: false, code: "VALIDATION_ERROR" });
  });

  it("there is no transition out of RETIRED — it's a terminal state", () => {
    const result = evaluateTransition({
      currentStatus: "RETIRED",
      requestedStatus: "DRAFT_NOT_FOR_PUBLICATION",
      outcome: "changes_requested",
      actorRole: "admin",
    });
    expect(result).toMatchObject({ allowed: false, code: "CONFLICT" });
  });

  it("leaving the status unchanged (a comment-only review) is allowed for any staff role, as long as the outcome isn't 'approved'", () => {
    const result = evaluateTransition({
      currentStatus: "DRAFT_NOT_FOR_PUBLICATION",
      requestedStatus: "DRAFT_NOT_FOR_PUBLICATION",
      outcome: "changes_requested",
      actorRole: "reviewer",
    });
    expect(result).toEqual({ allowed: true });
  });

  it("a comment-only review can't be marked 'approved' — that must move the lesson forward", () => {
    const result = evaluateTransition({
      currentStatus: "EXPERT_REVIEWED",
      requestedStatus: "EXPERT_REVIEWED",
      outcome: "approved",
      actorRole: "admin",
    });
    expect(result).toMatchObject({ allowed: false, code: "VALIDATION_ERROR" });
  });
});

describe("availableActions", () => {
  it("only lists actions evaluateTransition itself would allow, for every status and role", () => {
    const statuses = ["DRAFT_NOT_FOR_PUBLICATION", "EXPERT_REVIEWED", "PUBLISHED", "RETIRED"] as const;
    for (const currentStatus of statuses) {
      for (const actorRole of ["reviewer", "admin"] as const) {
        for (const action of availableActions(currentStatus, actorRole)) {
          expect(evaluateTransition(action)).toEqual({ allowed: true });
        }
      }
    }
  });

  it("a reviewer sees fewer actions on an EXPERT_REVIEWED lesson than an admin does (no publish option)", () => {
    const reviewerActions = availableActions("EXPERT_REVIEWED", "reviewer");
    const adminActions = availableActions("EXPERT_REVIEWED", "admin");
    expect(reviewerActions.some((action) => action.requestedStatus === "PUBLISHED")).toBe(false);
    expect(adminActions.some((action) => action.requestedStatus === "PUBLISHED")).toBe(true);
  });

  it("offers nothing for a RETIRED lesson — it's terminal", () => {
    expect(availableActions("RETIRED", "admin")).toEqual([]);
  });
});

describe("bumpVersion", () => {
  it("increments the trailing numeric segment", () => {
    expect(bumpVersion("0.0.1")).toBe("0.0.2");
    expect(bumpVersion("1.9")).toBe("1.10");
    expect(bumpVersion("3")).toBe("4");
  });

  it("falls back to a '+1' suffix for a non-numeric trailing segment, rather than throwing", () => {
    expect(bumpVersion("v1")).toBe("v1+1");
  });
});
