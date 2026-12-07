"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { CURRENT_TERMS_VERSION } from "@/lib/constants";

export function CreateFamilyForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate() {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/v1/families", { method: "POST", body: JSON.stringify({ consentVersion: CURRENT_TERMS_VERSION }) });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}
      <button type="button" className="button button-primary" onClick={handleCreate} disabled={submitting}>
        {submitting ? "Creating…" : "Create family"}
      </button>
    </div>
  );
}
