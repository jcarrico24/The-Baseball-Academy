import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonChapterPlayer } from "@/app/_components/lesson-chapter-player";
import { getCurrentAccount } from "@/lib/guards";
import { lessonDetail } from "@/lib/lessons";
import { LessonAudioPlayer } from "./_components/lesson-audio-player";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const { id } = await params;
  const lesson = await prisma.lesson.findFirst({ where: { id, reviewStatus: "PUBLISHED" } });
  if (!lesson) notFound();

  const detail = lessonDetail(lesson);

  return (
    <main className="page">
      <p>
        <Link href="/lessons">&larr; Back to lessons</Link>
      </p>
      <h1>{detail.title}</h1>
      <p className="muted">
        {detail.track} · {detail.skillBand} · ~{detail.estimated_minutes} min · {detail.equipment}
      </p>

      <section className="card">
        <p>
          <strong>Objective:</strong> {detail.objective}
        </p>
      </section>

      {detail.chapters && detail.chapters.length > 0 ? (
        <LessonChapterPlayer chapters={detail.chapters} instructor={detail.instructor} />
      ) : (
        <>
          <section>
            <h2>Demonstration</h2>
            <p className="muted video-placeholder">
              No video yet — this lesson has no licensed demonstration recorded ({detail.video_status}). Use the
              audio coaching and the steps below instead.
            </p>
          </section>

          <LessonAudioPlayer script={detail.coach_audio_script} />
        </>
      )}

      <section>
        <h2>Coaching cues</h2>
        <ul>
          {detail.coaching_cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </section>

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
        <h2>Make it easier</h2>
        <p>{detail.easier}</p>
      </section>

      <section>
        <h2>For the parent</h2>
        <p>{detail.parent_instructions}</p>
        <p className="muted">{detail.measurement}</p>
      </section>
    </main>
  );
}
