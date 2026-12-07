"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

export function CompleteDeletionButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleComplete() {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/admin/deletion-requests/${requestId}/complete`, { method: "POST" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>
        Complete deletion
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Confirm completing deletion">
      <p>This anonymizes every account on the family and soft-deletes its players. This cannot be undone. Are you sure?</p>
      <button type="button" className="button button-primary" onClick={handleComplete} disabled={submitting}>
        {submitting ? "Completing…" : "Yes, complete deletion"}
      </button>{" "}
      <button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>
        Cancel
      </button>
      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
