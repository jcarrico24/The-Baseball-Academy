import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { lessonDetail } from "@/lib/lessons";
import { LessonAudioPlayer } from "@/app/lessons/[id]/_components/lesson-audio-player";
import { SessionResultForm } from "./_components/session-result-form";

// Guided session (M4) — walks a scheduled plan item's lesson, then either
// shows the parent result-entry form or, once recorded, the saved result.
// Reuses lib/lessons.ts's lessonDetail rather than duplicating lesson
// content shaping.
export default async function GuidedSessionPage({ params }: { params: Promise<{ id: string; itemId: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const { id: playerId, itemId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) notFound();

  const planItem = await prisma.planItem.findUnique({
    where: { id: itemId },
    include: { plan: true, lesson: true, sessionResults: true },
  });
  // Also require the item's own plan to belong to this exact player: a
  // sibling's plan item could otherwise 200 here since both players share a
  // family (the family-level authorization above only confirms the caller's
  // family, not which of its players this URL is about).
  if (!planItem || planItem.plan.playerId !== player.id) notFound();

  const detail = lessonDetail(planItem.lesson);
  const existingResult = planItem.sessionResults[0] ?? null;
  const outcome = (existingResult?.outcome ?? {}) as { countsOrObservations?: string; oneThingLearned?: string };

  return (
    <main className="page">
      <p>
        <Link href={`/dashboard/players/${player.id}/plan`}>&larr; Back to {player.nickname}&apos;s plan</Link>
      </p>
      <h1>{detail.title}</h1>
      <p className="muted">
        Scheduled for {planItem.scheduledOn.toISOString().slice(0, 10)} · {detail.track} · ~
        {detail.estimated_minutes} min · {detail.equipment}
      </p>

      <section className="card">
        <p>
          <strong>Objective:</strong> {detail.objective}
        </p>
      </section>

      <LessonAudioPlayer script={detail.coach_audio_script} />

      <section>
        <h2>Steps</h2>
        <ol>
          {detail.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="card safety-reminder">
        <h2>Safety reminder</h2>
        <p>{detail.stop_conditions}</p>
      </section>

      <section>
        <h2>For the parent</h2>
        <p>{detail.parent_instructions}</p>
      </section>

      <section>
        <h2>Record this session</h2>
        {existingResult ? (
          <div className="card" role="status">
            <p>
              Recorded {existingResult.completedAt.toISOString().slice(0, 10)}
              {outcome.countsOrObservations ? (
                <>
                  <br />
                  <strong>Notes:</strong> {outcome.countsOrObservations}
                </>
              ) : null}
              {outcome.oneThingLearned ? (
                <>
                  <br />
                  <strong>One thing learned:</strong> {outcome.oneThingLearned}
                </>
              ) : null}
            </p>
          </div>
        ) : (
          <SessionResultForm planItemId={planItem.id} />
        )}
      </section>
    </main>
  );
}
