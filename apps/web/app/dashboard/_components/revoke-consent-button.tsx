"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";

export function RevokeConsentButton({ familyId, consentId }: { familyId: string; consentId: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function handleRevoke() {
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/families/${familyId}/consents/${consentId}/revoke`, { method: "POST" });
      router.refresh();
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>
        Withdraw consent
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Confirm withdrawing consent">
      <p>Withdrawing consent blocks adding new players until consent is granted again. Are you sure?</p>
      <button type="button" className="button button-primary" onClick={handleRevoke} disabled={submitting}>
        {submitting ? "Withdrawing…" : "Yes, withdraw consent"}
      </button>{" "}
      <button type="button" className="button button-secondary" onClick={() => setConfirming(false)}>
        Cancel
      </button>
    </div>
  );
}
