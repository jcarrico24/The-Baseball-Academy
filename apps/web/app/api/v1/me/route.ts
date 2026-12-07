import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { getCurrentAccount } from "@/lib/guards";

export async function GET() {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const memberships = await prisma.familyMember.findMany({
    where: { accountId: account.id },
    include: {
      family: {
        include: {
          players: {
            where: { deletedAt: null },
            select: { id: true, nickname: true, ageBand: true, createdAt: true },
          },
        },
      },
    },
  });

  return NextResponse.json({
    account: { id: account.id, email: account.email, role: account.role, createdAt: account.createdAt },
    families: memberships.map((membership) => ({
      id: membership.family.id,
      plan: membership.family.plan,
      memberRole: membership.memberRole,
      createdAt: membership.family.createdAt,
      players: membership.family.players,
    })),
  });
}
