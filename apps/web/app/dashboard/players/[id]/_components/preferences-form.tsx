"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WEEKDAYS, type Weekday } from "@/lib/dates";

interface Preferences {
  positions: string[];
  equipment: string[];
  availableDays: string[];
  minutesPerSession: number;
}

function toList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export function PreferencesForm({ playerId, initial }: { playerId: string; initial: Preferences }) {
  const router = useRouter();
  const [positions, setPositions] = useState(initial.positions.join(", "));
  const [equipment, setEquipment] = useState(initial.equipment.join(", "));
  // Constrained to WEEKDAYS (not free text) so the planner (M3) can map each
  // selection directly onto a calendar date within a requested week.
  const [availableDays, setAvailableDays] = useState<Weekday[]>(
    initial.availableDays.filter((day): day is Weekday => (WEEKDAYS as readonly string[]).includes(day)),
  );
  const [minutesPerSession, setMinutesPerSession] = useState(initial.minutesPerSession);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/players/${playerId}/preferences`, {
        method: "PATCH",
        body: JSON.stringify({
          positions: toList(positions),
          equipment: toList(equipment),
          availableDays,
          minutesPerSession,
        }),
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form">
      <label htmlFor="positions">Positions (comma separated)</label>
      <input id="positions" value={positions} onChange={(event) => setPositions(event.target.value)} />

      <label htmlFor="equipment">Equipment (comma separated)</label>
      <input id="equipment" value={equipment} onChange={(event) => setEquipment(event.target.value)} />

      <fieldset className="weekday-picker">
        <legend>Available days</legend>
        {WEEKDAYS.map((day) => (
          <label key={day} className="checkbox-row weekday-option">
            <input
              type="checkbox"
              checked={availableDays.includes(day)}
              onChange={(event) =>
                setAvailableDays((current) =>
                  event.target.checked ? [...current, day] : current.filter((d) => d !== day),
                )
              }
            />
            <span>{WEEKDAY_LABEL[day]}</span>
          </label>
        ))}
      </fieldset>

      <label htmlFor="minutesPerSession">Minutes per session</label>
      <input
        id="minutesPerSession"
        type="number"
        min={5}
        max={120}
        value={minutesPerSession}
        onChange={(event) => setMinutesPerSession(Number(event.target.value))}
      />

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}
      {saved ? <p role="status">Saved.</p> : null}

      <button type="submit" className="button button-primary" disabled={submitting}>
        {submitting ? "Saving…" : "Save preferences"}
      </button>
    </form>
  );
}
