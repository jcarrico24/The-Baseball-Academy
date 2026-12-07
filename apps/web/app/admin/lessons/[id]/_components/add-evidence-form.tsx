"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

// SCREENS_AND_FLOWS.md screen 12: "evidence citations." accessStatus is
// free text on purpose — see lib/validation.ts's comment on why there's no
// fixed vocabulary to pick from here.
export function AddEvidenceForm({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [accessStatus, setAccessStatus] = useState("unreviewed");
  const [claim, setClaim] = useState("");
  const [evidenceGrade, setEvidenceGrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/admin/lessons/${lessonId}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          sourceUrl,
          sourceTitle,
          sourceType,
          accessStatus,
          claim,
          evidenceGrade: evidenceGrade || null,
        }),
      });
      setSourceUrl("");
      setSourceTitle("");
      setSourceType("");
      setClaim("");
      setEvidenceGrade("");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <label htmlFor="claim">Claim this source supports</label>
      <input id="claim" value={claim} onChange={(event) => setClaim(event.target.value)} required />

      <label htmlFor="sourceUrl">Source URL</label>
      <input
        id="sourceUrl"
        type="url"
        value={sourceUrl}
        onChange={(event) => setSourceUrl(event.target.value)}
        required
      />

      <label htmlFor="sourceTitle">Source title</label>
      <input id="sourceTitle" value={sourceTitle} onChange={(event) => setSourceTitle(event.target.value)} required />

      <label htmlFor="sourceType">Source type</label>
      <input
        id="sourceType"
        placeholder="e.g. peer-reviewed study, governing-body guideline"
        value={sourceType}
        onChange={(event) => setSourceType(event.target.value)}
        required
      />

      <label htmlFor="accessStatus">Access status</label>
      <input id="accessStatus" value={accessStatus} onChange={(event) => setAccessStatus(event.target.value)} required />

      <label htmlFor="evidenceGrade">Evidence grade (optional)</label>
      <input id="evidenceGrade" value={evidenceGrade} onChange={(event) => setEvidenceGrade(event.target.value)} />

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Saving…" : "Add evidence link"}
      </button>
    </form>
  );
}
