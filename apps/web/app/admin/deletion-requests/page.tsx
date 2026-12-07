import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/guards";
import { CompleteDeletionButton } from "./_components/complete-deletion-button";

// Admin-only: fulfilling the family-owner deletion requests created at
// /dashboard/privacy. Admin, not reviewer — this is destructive, same
// role split as the publication gate's publish/retire actions.
export default async function DeletionRequestsPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (account.role !== "admin") notFound();

  const requests = await prisma.deletionRequest.findMany({
    orderBy: { requestedAt: "asc" },
    include: { requester: { select: { email: true } }, family: { select: { id: true } } },
  });

  return (
    <main className="page">
      <h1>Deletion requests</h1>
      <ul className="card-list">
        {requests.map((request) => (
          <li className="card" key={request.id}>
            <p>
              Family {request.family.id} &mdash; requested by {request.requester.email} on{" "}
              {request.requestedAt.toLocaleDateString()}
            </p>
            {request.completedAt ? (
              <p className="muted">Completed {request.completedAt.toLocaleDateString()}</p>
            ) : (
              <CompleteDeletionButton requestId={request.id} />
            )}
          </li>
        ))}
        {requests.length === 0 ? <p className="muted">No deletion requests on file.</p> : null}
      </ul>
      <p>
        <Link href="/admin/lessons">&larr; Lesson review queue</Link>
      </p>
    </main>
  );
}
