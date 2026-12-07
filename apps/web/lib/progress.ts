// Progress history (M4) — product/SCREENS_AND_FLOWS.md screen 9: "simple
// trend charts and completed skills; distinguish practice participation
// from demonstrated mastery; avoid public rankings." There is no scoring or
// assessment anywhere in this feature: a "completed" session_result just
// means a guardian recorded that the session happened. The disclaimer below
// is returned alongside every summary so a UI can never present participation
// counts as a mastery claim.
export const PARTICIPATION_DISCLAIMER =
  "Reflects practice participation logged by a parent, not a validated measure of skill mastery.";

export interface CompletedSession {
  lessonId: string;
  lessonTitle: string;
  track: string;
  completedAt: Date;
  outcome: Record<string, unknown>;
}

export interface WeeklyCount {
  weekStart: string;
  completedCount: number;
}

export interface PracticedLesson {
  lessonId: string;
  lessonTitle: string;
  track: string;
  timesCompleted: number;
  lastCompletedAt: string;
}

export interface RecentResult {
  lessonId: string;
  lessonTitle: string;
  completedAt: string;
  oneThingLearned: string | null;
  notes: string | null;
}

export interface ProgressSummary {
  weeklyCounts: WeeklyCount[];
  practicedLessons: PracticedLesson[];
  recentResults: RecentResult[];
  disclaimer: string;
}

function mondayOf(date: Date): Date {
  const utcMidnight = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utcMidnight.getUTCDay(); // 0=Sun .. 6=Sat
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  utcMidnight.setUTCDate(utcMidnight.getUTCDate() - daysSinceMonday);
  return utcMidnight;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function stringField(outcome: Record<string, unknown>, key: string): string | null {
  const value = outcome[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

// Pure function: same sessions + same `now` always produce the same
// summary. `now` is a parameter (not read internally) so tests don't depend
// on the clock, matching lib/planner.ts's determinism rule.
export function summarizeProgress(sessions: CompletedSession[], now: Date, weeksBack = 8): ProgressSummary {
  const currentMonday = mondayOf(now);
  const weeks: WeeklyCount[] = [];
  for (let i = weeksBack - 1; i >= 0; i--) {
    const weekStart = new Date(currentMonday);
    weekStart.setUTCDate(weekStart.getUTCDate() - i * 7);
    weeks.push({ weekStart: isoDate(weekStart), completedCount: 0 });
  }
  const weekIndexByStart = new Map(weeks.map((week, index) => [week.weekStart, index]));

  const practicedByLesson = new Map<string, PracticedLesson>();

  for (const session of sessions) {
    const weekIndex = weekIndexByStart.get(isoDate(mondayOf(session.completedAt)));
    if (weekIndex !== undefined) weeks[weekIndex].completedCount += 1;

    const existing = practicedByLesson.get(session.lessonId);
    const completedAtIso = session.completedAt.toISOString();
    if (!existing) {
      practicedByLesson.set(session.lessonId, {
        lessonId: session.lessonId,
        lessonTitle: session.lessonTitle,
        track: session.track,
        timesCompleted: 1,
        lastCompletedAt: completedAtIso,
      });
    } else {
      existing.timesCompleted += 1;
      if (completedAtIso > existing.lastCompletedAt) existing.lastCompletedAt = completedAtIso;
    }
  }

  const practicedLessons = Array.from(practicedByLesson.values()).sort((a, b) =>
    b.lastCompletedAt.localeCompare(a.lastCompletedAt),
  );

  const recentResults: RecentResult[] = [...sessions]
    .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
    .slice(0, 10)
    .map((session) => ({
      lessonId: session.lessonId,
      lessonTitle: session.lessonTitle,
      completedAt: session.completedAt.toISOString(),
      oneThingLearned: stringField(session.outcome, "oneThingLearned"),
      notes: stringField(session.outcome, "countsOrObservations"),
    }));

  return { weeklyCounts: weeks, practicedLessons, recentResults, disclaimer: PARTICIPATION_DISCLAIMER };
}
