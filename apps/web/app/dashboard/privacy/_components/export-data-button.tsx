"use client";

import { useState } from "react";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

interface ExportResponse {
  jobId: string;
  status: string;
  generatedAt: string;
  data: unknown;
}

// product/SCREENS_AND_FLOWS.md screen 11: "data export/delete." The route
// builds and returns the export synchronously (see its comment on why) —
// this just triggers a browser download of that JSON rather than leaving it
// sitting in a fetch response the parent has no way to save.
export function ExportDataButton({ familyId }: { familyId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleExport() {
    setError(null);
    setSubmitting(true);
    try {
      const result = await apiFetch<ExportResponse>(`/api/v1/families/${familyId}/export`, { method: "POST" });
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `baseball-academy-export-${result.generatedAt.slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <button type="button" className="button button-secondary" onClick={handleExport} disabled={submitting}>
        {submitting ? "Preparing…" : "Download my data"}
      </button>
      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
