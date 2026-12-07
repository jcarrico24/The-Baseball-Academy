import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";

// Staff triage queue for M7 pilot feedback — admin and reviewer both, same
// as the lesson-review queue, since reading feedback isn't destructive the
// way completing a deletion request is.
export default async function AdminFeedbackPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (!isStaffAccount(account)) notFound();

  const feedback = await prisma.pilotFeedback.findMany({
    orderBy: { createdAt: "desc" },
    include: { submitter: { select: { email: true } }, player: { select: { nickname: true } } },
  });

  return (
    <main className="page">
      <h1>Pilot feedback</h1>
      <p className="muted">
        Every submission from a pilot family. This is the mechanism for M7 (&ldquo;usability feedback, parent
        comprehension&rdquo;) &mdash; what still requires a real pilot and a real person reading these is described
        in the README, not in this page.
      </p>
      <ul className="card-list">
        {feedback.map((item) => (
          <li className="card" key={item.id}>
            <p className="muted">
              {item.category} &middot; {item.submitter.email}
              {item.player ? ` · ${item.player.nickname}` : ""} &middot; {item.createdAt.toLocaleDateString()}
            </p>
            {item.understoodInstructions !== null ? (
              <p className="muted">Could follow instructions without help: {item.understoodInstructions ? "Yes" : "No"}</p>
            ) : null}
            {item.rating !== null ? <p className="muted">Ease of use: {item.rating}/5</p> : null}
            <p>{item.message}</p>
          </li>
        ))}
        {feedback.length === 0 ? <p className="muted">No feedback submitted yet.</p> : null}
      </ul>
      <p>
        <Link href="/admin/lessons">&larr; Lesson review queue</Link>
      </p>
    </main>
  );
}
