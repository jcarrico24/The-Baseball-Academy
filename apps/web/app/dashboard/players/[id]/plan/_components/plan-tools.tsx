"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { ApiRequestError, apiFetch } from "@/lib/api-client";
import { THROWING_ACTIVITY_TYPES } from "@/lib/validation";

interface PlanItem {
  id: string;
  date: string;
  lessonId: string;
}

interface PlanExclusion {
  lessonId: string;
  reason: string;
}

interface GeneratedPlan {
  weekStart: string;
  status: string;
  items: PlanItem[];
  excluded: PlanExclusion[];
  disclaimer: string;
}

function mostRecentMonday(): string {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun .. 6=Sat
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(now);
  monday.setDate(now.getDate() - daysSinceMonday);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

function parseDateList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function PlanTools({ playerId }: { playerId: string }) {
  // --- Safety check-in ---
  const [activityType, setActivityType] = useState("general");
  const [painFlag, setPainFlag] = useState(false);
  const [fatigueFlag, setFatigueFlag] = useState(false);
  const [heatFlag, setHeatFlag] = useState(false);
  const [medicalRestrictionFlag, setMedicalRestrictionFlag] = useState(false);
  const [checkinSaved, setCheckinSaved] = useState(false);
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [checkinSubmitting, setCheckinSubmitting] = useState(false);

  async function submitCheckin(event: FormEvent) {
    event.preventDefault();
    setCheckinError(null);
    setCheckinSaved(false);
    setCheckinSubmitting(true);
    try {
      await apiFetch(`/api/v1/players/${playerId}/checkins`, {
        method: "POST",
        body: JSON.stringify({ activityType, painFlag, fatigueFlag, heatFlag, medicalRestrictionFlag }),
      });
      setCheckinSaved(true);
    } catch (err) {
      setCheckinError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setCheckinSubmitting(false);
    }
  }

  // --- Throwing log ---
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [throwActivityType, setThrowActivityType] = useState<(typeof THROWING_ACTIVITY_TYPES)[number]>("practice_throwing");
  const [pitchCount, setPitchCount] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [logSaved, setLogSaved] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [logSubmitting, setLogSubmitting] = useState(false);

  async function submitThrowingLog(event: FormEvent) {
    event.preventDefault();
    setLogError(null);
    setLogSaved(false);
    setLogSubmitting(true);
    try {
      await apiFetch(`/api/v1/players/${playerId}/throwing-activities`, {
        method: "POST",
        body: JSON.stringify({
          occurredOn,
          activityType: throwActivityType,
          pitchCount: pitchCount === "" ? null : Number(pitchCount),
          durationMinutes: durationMinutes === "" ? null : Number(durationMinutes),
        }),
      });
      setLogSaved(true);
      setPitchCount("");
      setDurationMinutes("");
    } catch (err) {
      setLogError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLogSubmitting(false);
    }
  }

  // --- Plan generation ---
  const [weekStart, setWeekStart] = useState(mostRecentMonday);
  const [gameDatesText, setGameDatesText] = useState("");
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [safetyBlock, setSafetyBlock] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planSubmitting, setPlanSubmitting] = useState(false);

  async function generatePlan(event: FormEvent) {
    event.preventDefault();
    setPlanError(null);
    setSafetyBlock(null);
    setPlan(null);
    setPlanSubmitting(true);
    try {
      const result = await apiFetch<GeneratedPlan>(`/api/v1/players/${playerId}/plans/generate`, {
        method: "POST",
        body: JSON.stringify({ weekStart, gameDates: parseDateList(gameDatesText) }),
      });
      setPlan(result);
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === "SAFETY_BLOCKED") {
        setSafetyBlock(err.message);
      } else {
        setPlanError(err instanceof Error ? err.message : "Something went wrong.");
      }
    } finally {
      setPlanSubmitting(false);
    }
  }

  return (
    <>
      <section>
        <h2>Today&apos;s safety check-in</h2>
        <p className="muted">Pain or a medical restriction stops affected training; this never diagnoses anything.</p>
        <form onSubmit={submitCheckin} className="auth-form">
          <label htmlFor="activityType">Activity</label>
          <input id="activityType" value={activityType} onChange={(event) => setActivityType(event.target.value)} />

          <label className="checkbox-row">
            <input type="checkbox" checked={painFlag} onChange={(event) => setPainFlag(event.target.checked)} />
            <span>Pain</span>
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={fatigueFlag} onChange={(event) => setFatigueFlag(event.target.checked)} />
            <span>Fatigue</span>
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={heatFlag} onChange={(event) => setHeatFlag(event.target.checked)} />
            <span>Possible heat illness symptoms</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={medicalRestrictionFlag}
              onChange={(event) => setMedicalRestrictionFlag(event.target.checked)}
            />
            <span>Medical restriction in effect</span>
          </label>

          {checkinError ? (
            <p role="alert" className="form-error">
              {checkinError}
            </p>
          ) : null}
          {checkinSaved ? <p role="status">Check-in recorded.</p> : null}

          <button type="submit" className="button button-primary" disabled={checkinSubmitting}>
            {checkinSubmitting ? "Saving…" : "Save check-in"}
          </button>
        </form>
      </section>

      <section>
        <h2>Throwing log</h2>
        <p className="muted">
          Recorded for your own judgment, not converted into a game pitch count &mdash; no official rest limits are
          applied to it.
        </p>
        <form onSubmit={submitThrowingLog} className="auth-form">
          <label htmlFor="occurredOn">Date</label>
          <input
            id="occurredOn"
            type="date"
            value={occurredOn}
            onChange={(event) => setOccurredOn(event.target.value)}
          />

          <label htmlFor="throwActivityType">Type</label>
          <select
            id="throwActivityType"
            value={throwActivityType}
            onChange={(event) => setThrowActivityType(event.target.value as (typeof THROWING_ACTIVITY_TYPES)[number])}
          >
            {THROWING_ACTIVITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.replace("_", " ")}
              </option>
            ))}
          </select>

          <label htmlFor="pitchCount">Pitch count (if any)</label>
          <input
            id="pitchCount"
            type="number"
            min={0}
            max={300}
            value={pitchCount}
            onChange={(event) => setPitchCount(event.target.value)}
          />

          <label htmlFor="durationMinutes">Duration (minutes)</label>
          <input
            id="durationMinutes"
            type="number"
            min={0}
            max={480}
            value={durationMinutes}
            onChange={(event) => setDurationMinutes(event.target.value)}
          />

          {logError ? (
            <p role="alert" className="form-error">
              {logError}
            </p>
          ) : null}
          {logSaved ? <p role="status">Throwing activity logged.</p> : null}

          <button type="submit" className="button button-primary" disabled={logSubmitting}>
            {logSubmitting ? "Saving…" : "Log throwing activity"}
          </button>
        </form>
      </section>

      <section>
        <h2>This week&apos;s plan</h2>
        <form onSubmit={generatePlan} className="auth-form">
          <label htmlFor="weekStart">Week starting</label>
          <input id="weekStart" type="date" value={weekStart} onChange={(event) => setWeekStart(event.target.value)} />

          <label htmlFor="gameDates">Team game/practice dates this week (comma separated, optional)</label>
          <input
            id="gameDates"
            placeholder="2026-12-07, 2026-12-10"
            value={gameDatesText}
            onChange={(event) => setGameDatesText(event.target.value)}
          />
          <p className="hint">No hard throwing is scheduled on a date listed here.</p>

          {planError ? (
            <p role="alert" className="form-error">
              {planError}
            </p>
          ) : null}

          <button type="submit" className="button button-primary" disabled={planSubmitting}>
            {planSubmitting ? "Generating…" : "Generate this week's plan"}
          </button>
        </form>

        {safetyBlock ? (
          <div className="card safety-reminder" role="alert">
            <h3>Training is paused for this player</h3>
            <p>{safetyBlock}</p>
          </div>
        ) : null}

        {plan ? (
          <div className="card">
            <p>
              <strong>Week of {plan.weekStart}</strong> &mdash; status: {plan.status}
            </p>
            {plan.items.length === 0 ? (
              <p className="muted">No sessions could be scheduled &mdash; see the exclusions below.</p>
            ) : (
              <ul>
                {plan.items.map((item) => (
                  <li key={item.id}>
                    {item.date}:{" "}
                    <Link href={`/dashboard/players/${playerId}/plan/items/${item.id}`}>{item.lessonId}</Link>
                  </li>
                ))}
              </ul>
            )}
            {plan.excluded.length > 0 ? (
              <>
                <p>
                  <strong>Not included this week:</strong>
                </p>
                <ul>
                  {plan.excluded.map((exclusion) => (
                    <li key={exclusion.lessonId} className="muted">
                      {exclusion.lessonId}: {exclusion.reason}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="muted">{plan.disclaimer}</p>
          </div>
        ) : null}
      </section>
    </>
  );
}
