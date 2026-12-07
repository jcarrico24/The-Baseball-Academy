import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { summarizeProgress } from "@/lib/progress";
import { WeeklyTrendChart } from "./_components/weekly-trend-chart";

// Progress history (M4) — product/SCREENS_AND_FLOWS.md screen 9: simple
// trend chart + completed skills, with practice participation kept
// explicitly separate from any claim of mastery (there is no mastery
// scoring in this app at all — see lib/progress.ts).
export default async function PlayerProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const { id } = await params;
  const player = await getAuthorizedPlayer(account.id, id);
  if (!player) notFound();

  const results = await prisma.sessionResult.findMany({
    where: { playerId: player.id },
    include: { planItem: { include: { lesson: { select: { title: true, track: true } } } } },
  });

  const summary = summarizeProgress(
    results.map((result) => ({
      lessonId: result.planItem.lessonId,
      lessonTitle: result.planItem.lesson.title,
      track: result.planItem.lesson.track,
      completedAt: result.completedAt,
      outcome: (result.outcome ?? {}) as Record<string, unknown>,
    })),
    new Date(),
  );

  return (
    <main className="page">
      <p>
        <Link href={`/dashboard/players/${player.id}`}>&larr; Back to {player.nickname}</Link>
      </p>
      <h1>{player.nickname}&apos;s progress</h1>
      <p className="muted safety-reminder">{summary.disclaimer}</p>

      <section>
        <h2>Sessions completed per week</h2>
        {summary.weeklyCounts.every((week) => week.completedCount === 0) ? (
          <p className="muted">No sessions recorded yet.</p>
        ) : (
          <WeeklyTrendChart weeklyCounts={summary.weeklyCounts} />
        )}
      </section>

      <section>
        <h2>Lessons practiced</h2>
        {summary.practicedLessons.length === 0 ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <ul>
            {summary.practicedLessons.map((lesson) => (
              <li key={lesson.lessonId}>
                {lesson.lessonTitle} ({lesson.track}) &mdash; practiced {lesson.timesCompleted}{" "}
                {lesson.timesCompleted === 1 ? "time" : "times"}, last on{" "}
                {lesson.lastCompletedAt.slice(0, 10)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Recent notes</h2>
        {summary.recentResults.length === 0 ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <ul>
            {summary.recentResults.map((result, index) => (
              <li key={`${result.lessonId}-${result.completedAt}-${index}`} className="card">
                <strong>
                  {result.completedAt.slice(0, 10)}: {result.lessonTitle}
                </strong>
                {result.oneThingLearned ? <p>One thing learned: {result.oneThingLearned}</p> : null}
                {result.notes ? <p className="muted">{result.notes}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
