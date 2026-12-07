// Shared YYYY-MM-DD date handling for the planner + validation. Using
// Date.UTC throughout avoids host-timezone drift, and re-reading the parsed
// parts back out catches a calendar-invalid date (e.g. 2025-02-30, or
// 2025-02-29 in a non-leap year) that a plain regex can't.
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const [, yearStr, monthStr, dayStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

// `weekStart` is used as the anchor for day 0 (whatever weekday it actually
// falls on) rather than assuming it is always a Monday — nothing in
// API_CONTRACT.md requires weekStart to be a Monday, and asserting that would
// silently mis-schedule a plan requested for any other day.
export function dateForWeekday(weekStart: string, weekday: Weekday): string {
  const match = ISO_DATE_RE.exec(weekStart);
  if (!match) throw new Error(`invalid weekStart: ${weekStart}`);
  const [, yearStr, monthStr, dayStr] = match;
  const anchor = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)));
  const anchorWeekdayIndex = (anchor.getUTCDay() + 6) % 7; // 0=Mon .. 6=Sun
  const targetIndex = WEEKDAYS.indexOf(weekday);
  const offset = (targetIndex - anchorWeekdayIndex + 7) % 7;
  const result = new Date(anchor);
  result.setUTCDate(result.getUTCDate() + offset);
  return result.toISOString().slice(0, 10);
}
