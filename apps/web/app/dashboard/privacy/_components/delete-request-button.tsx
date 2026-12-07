"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

export function DeleteRequestButton({ familyId }: { familyId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest() {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/families/${familyId}/delete-request`, { method: "POST" });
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
        Request account deletion
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Confirm requesting account deletion">
      <p>
        This submits a request to permanently delete your family&apos;s account. A staff member reviews and carries
        out the request — it isn&apos;t instant. Are you sure?
      </p>
      <button type="button" className="button button-primary" onClick={handleRequest} disabled={submitting}>
        {submitting ? "Submitting…" : "Yes, request deletion"}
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
