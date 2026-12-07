import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";

const STATUS_LABEL: Record<string, string> = {
  DRAFT_NOT_FOR_PUBLICATION: "Draft — not for publication",
  EXPERT_REVIEWED: "Expert reviewed",
  PUBLISHED: "Published",
  RETIRED: "Retired",
};

export default async function AdminLessonsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (!isStaffAccount(account)) notFound();

  const lessons = await prisma.lesson.findMany({ orderBy: [{ reviewStatus: "asc" }, { title: "asc" }] });

  return (
    <main className="page">
      <h1>Lesson review queue</h1>
      <p className="muted">Signed in as {account.email} ({account.role})</p>

      <ul className="card-list">
        {lessons.map((lesson) => (
          <li className="card" key={lesson.id}>
            <Link href={`/admin/lessons/${lesson.id}`}>
              <strong>{lesson.title}</strong>
            </Link>
            <p className={`muted status-badge status-${lesson.reviewStatus.toLowerCase()}`}>
              {STATUS_LABEL[lesson.reviewStatus] ?? lesson.reviewStatus}
            </p>
            <p className="muted">
              {lesson.track} · {lesson.skillBand} · v{lesson.version}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
