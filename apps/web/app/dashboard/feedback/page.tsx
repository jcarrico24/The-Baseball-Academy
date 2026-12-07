import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/guards";
import { FeedbackForm } from "./_components/feedback-form";

// M7 pilot feedback — product/IMPLEMENTATION_PLAN_FOR_CLAUDE.md's M7
// bullet needs a way for a pilot family to actually report usability and
// comprehension problems while using the app, not after the fact. Open to
// any guardian member of a family (not owner-only, unlike /privacy).
export default async function FeedbackPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const membership = await prisma.familyMember.findFirst({
    where: { accountId: account.id },
    include: { family: { include: { players: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } } } } },
  });
  if (!membership) notFound();

  const history = await prisma.pilotFeedback.findMany({
    where: { familyId: membership.familyId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <main className="page">
      <p>
        <Link href="/dashboard">&larr; Back to dashboard</Link>
      </p>
      <h1>Feedback</h1>
      <p className="muted">
        Tell us what was confusing, what worked, or what broke. A real person on our team reads every submission
        before anything changes.
      </p>

      <FeedbackForm
        familyId={membership.familyId}
        players={membership.family.players.map((player) => ({ id: player.id, nickname: player.nickname }))}
      />

      {history.length > 0 ? (
        <section>
          <h2>Your past submissions</h2>
          <ul className="card-list">
            {history.map((item) => (
              <li className="card" key={item.id}>
                <p className="muted">
                  {item.category} &middot; {item.createdAt.toLocaleDateString()}
                </p>
                <p>{item.message}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
