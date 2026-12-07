import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/guards";
import { lessonSummary } from "@/lib/lessons";

export default async function LessonsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const lessons = await prisma.lesson.findMany({
    where: { reviewStatus: "PUBLISHED" },
    orderBy: { title: "asc" },
  });

  return (
    <main className="page">
      <p>
        <Link href="/dashboard">&larr; Back to dashboard</Link>
      </p>
      <h1>Learn a skill</h1>
      <p className="muted">
        Only lessons that have been explicitly approved appear here. Most of the curriculum is still an
        unreviewed draft and is not shown — see the admin review queue.
      </p>

      {lessons.length === 0 ? (
        <p className="muted">No published lessons yet.</p>
      ) : (
        <ul className="card-list">
          {lessons.map((lesson) => {
            const summary = lessonSummary(lesson);
            return (
              <li className="card" key={lesson.id}>
                <Link href={`/lessons/${lesson.id}`}>
                  <strong>{summary.title}</strong>
                </Link>
                <p className="muted">
                  {summary.track} · {summary.skillBand} · ~{summary.estimatedMinutes} min
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
