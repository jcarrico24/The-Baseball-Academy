"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiRequestError, apiFetch } from "@/lib/api-client";
import { FEEDBACK_CATEGORIES } from "@/lib/validation";

const CATEGORY_LABELS: Record<(typeof FEEDBACK_CATEGORIES)[number], string> = {
  usability: "Something was hard to use",
  comprehension: "Instructions were confusing",
  content: "A lesson itself (not the app)",
  technical: "Something broke / an error",
  other: "Something else",
};

interface Props {
  familyId: string;
  players: { id: string; nickname: string }[];
}

export function FeedbackForm({ familyId, players }: Props) {
  const router = useRouter();
  const [category, setCategory] = useState<(typeof FEEDBACK_CATEGORIES)[number]>("usability");
  const [playerId, setPlayerId] = useState("");
  // Parent-comprehension check per M7's bullet: a direct yes/no/unsure
  // rather than a rating, since "did you understand what to do without
  // extra help" is the actual question, not a 1-5 scale.
  const [understoodInstructions, setUnderstoodInstructions] = useState("");
  const [rating, setRating] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/families/${familyId}/feedback`, {
        method: "POST",
        body: JSON.stringify({
          category,
          playerId: playerId || null,
          understoodInstructions: understoodInstructions === "" ? null : understoodInstructions === "yes",
          rating: rating === "" ? null : Number(rating),
          message,
        }),
      });
      setMessage("");
      setRating("");
      setUnderstoodInstructions("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <label htmlFor="category">What is this about?</label>
      <select
        id="category"
        value={category}
        onChange={(event) => setCategory(event.target.value as (typeof FEEDBACK_CATEGORIES)[number])}
      >
        {FEEDBACK_CATEGORIES.map((value) => (
          <option key={value} value={value}>
            {CATEGORY_LABELS[value]}
          </option>
        ))}
      </select>

      {players.length > 0 ? (
        <>
          <label htmlFor="playerId">Which player, if any?</label>
          <select id="playerId" value={playerId} onChange={(event) => setPlayerId(event.target.value)}>
            <option value="">Not specific to one player</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.nickname}
              </option>
            ))}
          </select>
        </>
      ) : null}

      <label htmlFor="understoodInstructions">Could you follow the instructions without extra help?</label>
      <select
        id="understoodInstructions"
        value={understoodInstructions}
        onChange={(event) => setUnderstoodInstructions(event.target.value)}
      >
        <option value="">Prefer not to say</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>

      <label htmlFor="rating">Overall, how easy was this to use? (1 = very hard, 5 = very easy)</label>
      <select id="rating" value={rating} onChange={(event) => setRating(event.target.value)}>
        <option value="">Prefer not to say</option>
        {[1, 2, 3, 4, 5].map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>

      <label htmlFor="message">Tell us more</label>
      <textarea
        id="message"
        rows={4}
        required
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
