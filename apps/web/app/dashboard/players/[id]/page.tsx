import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { PreferencesForm } from "./_components/preferences-form";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const { id } = await params;
  const player = await getAuthorizedPlayer(account.id, id);
  if (!player) notFound();

  const preferences = await prisma.playerPreferences.findUnique({ where: { playerId: player.id } });

  return (
    <main className="page">
      <p>
        <Link href="/dashboard">&larr; Back to dashboard</Link>
      </p>
      <h1>{player.nickname}</h1>
      <p className="muted">Age band {player.ageBand}</p>
      <p>
        <Link href={`/dashboard/players/${player.id}/plan`}>Weekly safety check-in and plan</Link>
        {" · "}
        <Link href={`/dashboard/players/${player.id}/progress`}>Progress</Link>
      </p>

      <section>
        <h2>Preferences</h2>
        <PreferencesForm
          playerId={player.id}
          initial={{
            positions: (preferences?.positions as string[]) ?? [],
            equipment: (preferences?.equipment as string[]) ?? [],
            availableDays: (preferences?.availableDays as string[]) ?? [],
            minutesPerSession: preferences?.minutesPerSession ?? 25,
          }}
        />
      </section>
    </main>
  );
}
