import { prisma } from "@baseball-academy/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { TERMS_CONSENT_TYPE } from "@/lib/constants";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { AddPlayerForm } from "./_components/add-player-form";
import { CreateFamilyForm } from "./_components/create-family-form";
import { LogoutButton } from "./_components/logout-button";
import { RevokeConsentButton } from "./_components/revoke-consent-button";

export default async function DashboardPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  // admin/reviewer accounts (packages/db/seed.ts) are staff, not guardians —
  // they have no family and shouldn't see the "set up your family" flow.
  if (isStaffAccount(account)) {
    return (
      <main className="page">
        <div className="dashboard-header">
          <h1>Staff dashboard</h1>
          <LogoutButton />
        </div>
        <p className="muted">
          Signed in as {account.email} ({account.role})
        </p>
        <p>
          <Link href="/admin/lessons">Lesson review queue</Link>
          {" · "}
          <Link href="/admin/feedback">Pilot feedback</Link>
          {account.role === "admin" ? (
            <>
              {" · "}
              <Link href="/admin/deletion-requests">Deletion requests</Link>
            </>
          ) : null}
        </p>
      </main>
    );
  }

  const membership = await prisma.familyMember.findFirst({
    where: { accountId: account.id },
    include: {
      family: {
        include: {
          players: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
          consents: { orderBy: { grantedAt: "desc" } },
        },
      },
    },
  });

  return (
    <main className="page">
      <div className="dashboard-header">
        <h1>Family dashboard</h1>
        <LogoutButton />
      </div>
      <p className="muted">Signed in as {account.email}</p>
      <p>
        <Link href="/lessons">Learn a skill</Link>
        {" · "}
        <Link href="/dashboard/privacy">Privacy</Link>
        {" · "}
        <Link href="/dashboard/feedback">Feedback</Link>
      </p>

      {!membership ? (
        <section>
          <h2>Set up your family</h2>
          <p>You&apos;ll need to create a family (and record consent) before adding a player.</p>
          <CreateFamilyForm />
        </section>
      ) : (
        <>
          <ConsentSection
            familyId={membership.family.id}
            consent={membership.family.consents.find((c) => c.consentType === TERMS_CONSENT_TYPE && !c.revokedAt) ?? null}
          />

          <section>
            <h2>Players</h2>
            {membership.family.players.length === 0 ? (
              <p className="muted">No players yet.</p>
            ) : (
              <ul className="card-list">
                {membership.family.players.map((player) => (
                  <li className="card" key={player.id}>
                    <Link href={`/dashboard/players/${player.id}`}>
                      <strong>{player.nickname}</strong>
                    </Link>
                    <p className="muted">Age band {player.ageBand}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2>Add a player</h2>
            <AddPlayerForm
              familyId={membership.family.id}
              consentActive={membership.family.consents.some((c) => c.consentType === TERMS_CONSENT_TYPE && !c.revokedAt)}
            />
          </section>
        </>
      )}
    </main>
  );
}

function ConsentSection({
  familyId,
  consent,
}: {
  familyId: string;
  consent: { id: string; version: string; grantedAt: Date } | null;
}) {
  return (
    <section>
      <h2>Consent</h2>
      {consent ? (
        <div className="card">
          <p>
            Terms &amp; privacy consent active (version {consent.version}, granted{" "}
            {consent.grantedAt.toLocaleDateString()}).
          </p>
          <RevokeConsentButton familyId={familyId} consentId={consent.id} />
        </div>
      ) : (
        <div className="card">
          <p>Consent has been withdrawn. Adding new players is blocked until consent is granted again.</p>
        </div>
      )}
    </section>
  );
}
