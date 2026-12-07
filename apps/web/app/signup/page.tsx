"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { CURRENT_TERMS_VERSION } from "@/lib/constants";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!agreed) {
      setError("Please confirm you agree to the placeholder terms before continuing.");
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/register", { method: "POST", body: JSON.stringify({ email, password }) });
      await apiFetch("/api/v1/families", {
        method: "POST",
        body: JSON.stringify({ consentVersion: CURRENT_TERMS_VERSION }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page auth-page">
      <h1>Create a guardian account</h1>
      <p className="muted">
        This is a private prototype &mdash; see the banner on the home page for what&apos;s still required before
        any public launch.
      </p>

      <form onSubmit={handleSubmit} className="auth-form">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <p className="hint">At least 10 characters.</p>

        <label className="checkbox-row">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          <span>
            I agree to the placeholder terms &amp; privacy notice (version {CURRENT_TERMS_VERSION}). There is no real
            legal document yet &mdash; this just exercises the consent-recording flow.
          </span>
        </label>

        {error ? (
          <p role="alert" className="form-error">
            {error}
          </p>
        ) : null}

        <button type="submit" className="button button-primary" disabled={submitting}>
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="muted">
        Already have an account? <a href="/login">Log in</a>.
      </p>
    </main>
  );
}
