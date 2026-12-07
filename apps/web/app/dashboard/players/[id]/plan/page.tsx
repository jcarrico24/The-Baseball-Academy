import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { PlanTools } from "./_components/plan-tools";

export default async function PlayerPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");

  const { id } = await params;
  const player = await getAuthorizedPlayer(account.id, id);
  if (!player) notFound();

  const preferences = await prisma.playerPreferences.findUnique({ where: { playerId: player.id } });
  const availableDays = (preferences?.availableDays as string[] | undefined) ?? [];

  return (
    <main className="page">
      <p>
        <Link href={`/dashboard/players/${player.id}`}>&larr; Back to {player.nickname}</Link>
      </p>
      <h1>Weekly safety check-in and plan</h1>

      {availableDays.length === 0 ? (
        <p className="form-error" role="alert">
          No available days are set yet &mdash;{" "}
          <Link href={`/dashboard/players/${player.id}`}>set preferences</Link> first, or the plan will have no
          sessions to schedule.
        </p>
      ) : null}

      <PlanTools playerId={player.id} />
    </main>
  );
}
