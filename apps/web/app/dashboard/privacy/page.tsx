import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/guards";
import { DeleteRequestButton } from "./_components/delete-request-button";
import { ExportDataButton } from "./_components/export-data-button";

// Parent center (M6) — product/SCREENS_AND_FLOWS.md screen 11: "privacy,
// consent withdrawal, data export/delete." Consent withdrawal already
// lives on the dashboard (M1); this page holds export and delete-request,
// which engineering/API_CONTRACT.md scopes to the family's owner, not any
// guardian member.
export default async function PrivacyPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const membership = await prisma.familyMember.findFirst({ where: { accountId: account.id } });
  if (!membership) notFound();

  const pendingRequest =
    membership.memberRole === "owner"
      ? await prisma.deletionRequest.findFirst({ where: { familyId: membership.familyId, completedAt: null } })
      : null;

  return (
    <main className="page">
      <p>
        <Link href="/dashboard">&larr; Back to dashboard</Link>
      </p>
      <h1>Privacy</h1>

      {membership.memberRole !== "owner" ? (
        <p className="muted">Only your family&apos;s owner account can export or request deletion of this data.</p>
      ) : (
        <>
          <section>
            <h2>Export your data</h2>
            <p className="muted">Everything on file for your family: players, check-ins, plans, and consents.</p>
            <ExportDataButton familyId={membership.familyId} />
          </section>

          <section>
            <h2>Delete your account</h2>
            {pendingRequest ? (
              <p role="status">
                A deletion request is pending (submitted {pendingRequest.requestedAt.toLocaleDateString()}). A staff
                member will carry it out.
              </p>
            ) : (
              <DeleteRequestButton familyId={membership.familyId} />
            )}
          </section>
        </>
      )}
    </main>
  );
}
