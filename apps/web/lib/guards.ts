import { type Account, prisma } from "@baseball-academy/db";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./auth/session";

export { TERMS_CONSENT_TYPE } from "./constants";

// Every lookup below is scoped by the caller's own family/account id — this
// is the "scoped server queries" tenant isolation engineering/schema.sql
// calls for, so a request simply cannot see or touch another family's rows.

export async function getCurrentAccount(): Promise<Account | null> {
  const store = await cookies();
  const payload = verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
  if (!payload) return null;
  return prisma.account.findUnique({ where: { id: payload.sub } });
}

export async function getFamilyMembership(accountId: string, familyId: string) {
  return prisma.familyMember.findUnique({
    where: { familyId_accountId: { familyId, accountId } },
  });
}

export async function getPlayerInFamily(playerId: string, familyId: string) {
  return prisma.player.findFirst({
    where: { id: playerId, familyId, deletedAt: null },
  });
}

// For routes addressed by player id alone (no family id in the URL). Looks
// up the player, then checks the caller is a member of *that* player's
// family. Returns null both when the player doesn't exist and when the
// caller isn't authorized, so callers can return a uniform 404 and never
// leak whether another family's player id exists.
export async function getAuthorizedPlayer(accountId: string, playerId: string) {
  const player = await prisma.player.findFirst({ where: { id: playerId, deletedAt: null } });
  if (!player) return null;
  const membership = await getFamilyMembership(accountId, player.familyId);
  if (!membership) return null;
  return player;
}

// For the data export/delete-request routes (engineering/API_CONTRACT.md
// marks both "owner" only, distinct from a plain guardian family member).
// Same null-for-either-reason shape as getAuthorizedPlayer.
export async function getOwnedFamily(accountId: string, familyId: string) {
  const membership = await prisma.familyMember.findFirst({ where: { familyId, accountId, memberRole: "owner" } });
  if (!membership) return null;
  return prisma.family.findUnique({ where: { id: familyId } });
}

// For M7 pilot feedback — any guardian member of the family may submit
// feedback, not just the owner (unlike export/delete-request). Same
// null-for-either-reason shape as getOwnedFamily.
export async function getAuthorizedFamily(accountId: string, familyId: string) {
  const membership = await getFamilyMembership(accountId, familyId);
  if (!membership) return null;
  return prisma.family.findUnique({ where: { id: familyId } });
}

export async function hasActiveConsent(familyId: string, consentType: string): Promise<boolean> {
  const consent = await prisma.consent.findFirst({
    where: { familyId, consentType, revokedAt: null },
  });
  return consent !== null;
}

// admin/reviewer are staff roles (see packages/db/seed.ts) distinct from the
// guardian accounts every signup creates — used to gate the lesson-review
// queue and, in M5, the publication-gate transitions.
export function isStaffAccount(account: Account): boolean {
  return account.role === "admin" || account.role === "reviewer";
}

// For POST /plan-items/:id/results ("same family, completed item" per
// API_CONTRACT.md). Same null-for-either-reason shape as
// getAuthorizedPlayer: a plan item that doesn't exist and one that belongs
// to another family are indistinguishable to the caller — both 404.
export async function getAuthorizedPlanItem(accountId: string, planItemId: string) {
  const planItem = await prisma.planItem.findUnique({
    where: { id: planItemId },
    include: { plan: { include: { player: true } } },
  });
  if (!planItem) return null;
  const membership = await getFamilyMembership(accountId, planItem.plan.player.familyId);
  if (!membership) return null;
  return planItem;
}
