"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

// Parent result-entry form (product/SCREENS_AND_FLOWS.md screen 8):
// counts/observations the parent noticed, plus the player naming one thing
// they learned. Both are free text — there is no scoring field here, so the
// completed record can never read as a mastery assessment.
export function SessionResultForm({ planItemId }: { planItemId: string }) {
  const router = useRouter();
  const [countsOrObservations, setCountsOrObservations] = useState("");
  const [oneThingLearned, setOneThingLearned] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/plan-items/${planItemId}/results`, {
        method: "POST",
        body: JSON.stringify({
          completed: true,
          outcome: { countsOrObservations, oneThingLearned },
        }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <label htmlFor="countsOrObservations">What did you notice? (counts, reps, how it went)</label>
      <textarea
        id="countsOrObservations"
        rows={3}
        value={countsOrObservations}
        onChange={(event) => setCountsOrObservations(event.target.value)}
      />

      <label htmlFor="oneThingLearned">One thing the player learned today</label>
      <input
        id="oneThingLearned"
        value={oneThingLearned}
        onChange={(event) => setOneThingLearned(event.target.value)}
      />

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Saving…" : "Mark session complete"}
      </button>
    </form>
  );
}
