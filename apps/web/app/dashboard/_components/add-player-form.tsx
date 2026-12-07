"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { apiFetch } from "@/lib/api-client";

const AGE_BANDS = ["6-8", "9-12", "13-15", "16-18"] as const;

export function AddPlayerForm({ familyId, consentActive }: { familyId: string; consentActive: boolean }) {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [ageBand, setAgeBand] = useState<(typeof AGE_BANDS)[number]>(AGE_BANDS[1]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/families/${familyId}/players`, {
        method: "POST",
        body: JSON.stringify({ nickname, ageBand }),
      });
      setNickname("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!consentActive) {
    return <p className="muted">Grant consent again above before adding a player.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form">
      <label htmlFor="nickname">Nickname</label>
      <input
        id="nickname"
        required
        maxLength={60}
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
      />

      <label htmlFor="ageBand">Age band</label>
      <select id="ageBand" value={ageBand} onChange={(event) => setAgeBand(event.target.value as (typeof AGE_BANDS)[number])}>
        {AGE_BANDS.map((band) => (
          <option key={band} value={band}>
            {band}
          </option>
        ))}
      </select>

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Adding…" : "Add player"}
      </button>
    </form>
  );
}
