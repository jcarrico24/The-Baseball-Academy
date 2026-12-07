"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiRequestError, apiFetch } from "@/lib/api-client";
import type { LessonReviewStatus } from "@/lib/lessons";
import type { EvaluateTransitionInput, ReviewOutcome } from "@/lib/publication";

const STATUS_LABEL: Record<LessonReviewStatus, string> = {
  DRAFT_NOT_FOR_PUBLICATION: "stays a draft",
  EXPERT_REVIEWED: "expert reviewed",
  PUBLISHED: "published",
  RETIRED: "retired",
};

const OUTCOME_LABEL: Record<ReviewOutcome, string> = {
  approved: "Approve",
  changes_requested: "Request changes",
  rejected: "Reject",
  retired: "Retire",
};

function actionLabel(action: EvaluateTransitionInput): string {
  return `${OUTCOME_LABEL[action.outcome]} — ${STATUS_LABEL[action.requestedStatus]}`;
}

function actionKey(action: EvaluateTransitionInput): string {
  return `${action.requestedStatus}:${action.outcome}`;
}

// The review-action form (M5). `availableActions` (same function the route
// itself uses to validate) is passed in from the server component so the
// choices offered here can never drift from what the route will accept —
// see lib/publication.ts.
export function ReviewActionForm({
  lessonId,
  availableActions,
}: {
  lessonId: string;
  availableActions: EvaluateTransitionInput[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(availableActions[0] ? actionKey(availableActions[0]) : "");
  const [reviewerQualification, setReviewerQualification] = useState("");
  const [comments, setComments] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (availableActions.length === 0) {
    return <p className="muted">No review action is available for this lesson from your account&apos;s role.</p>;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const action = availableActions.find((candidate) => actionKey(candidate) === selected);
    if (!action) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/admin/lessons/${lessonId}`, {
        method: "PATCH",
        body: JSON.stringify({
          requestedStatus: action.requestedStatus,
          outcome: action.outcome,
          reviewerQualification,
          comments: comments || null,
        }),
      });
      setReviewerQualification("");
      setComments("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <label htmlFor="reviewAction">Action</label>
      <select id="reviewAction" value={selected} onChange={(event) => setSelected(event.target.value)}>
        {availableActions.map((action) => (
          <option key={actionKey(action)} value={actionKey(action)}>
            {actionLabel(action)}
          </option>
        ))}
      </select>

      <label htmlFor="reviewerQualification">Your qualification for this review</label>
      <input
        id="reviewerQualification"
        placeholder="e.g. USSSA-certified youth coach, 8 years"
        value={reviewerQualification}
        onChange={(event) => setReviewerQualification(event.target.value)}
        required
      />

      <label htmlFor="comments">Comments (optional)</label>
      <textarea id="comments" rows={3} value={comments} onChange={(event) => setComments(event.target.value)} />

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Saving…" : "Submit review"}
      </button>
    </form>
  );
}
