import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin } from "@/lib/http";

// POST /api/v1/admin/deletion-requests/:id/complete — admin only (not
// reviewer: this is destructive, same reasoning as lib/publication.ts's
// publish/retire gate). Carries out a pending request from
// POST /families/:id/delete-request.
//
// What "deleted" means here is a mechanical choice, not a legal one: every
// account on the family is anonymized (email replaced with a non-functional
// placeholder, password replaced with an unusable hash — login becomes
// impossible without erasing the account's id, which audit_events,
// lesson_reviews, etc. still reference by foreign key) and every player is
// soft-deleted (players.deleted_at, which getAuthorizedPlayer already
// treats as gone from every normal view). Consents, check-ins, and audit
// history are kept, anonymized, rather than hard-deleted — removing them
// would break the audit trail API_CONTRACT.md itself calls for. Whether
// this satisfies COPPA's actual deletion requirement (timing, backups,
// third-party processors) is exactly the counsel review
// README_START_HERE.md already flags as outstanding; this is the
// mechanism a real policy would plug into, not a finished one.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (account.role !== "admin") return apiError("FORBIDDEN", "Admin access only.");

  const { id } = await params;
  const deletionRequest = await prisma.deletionRequest.findUnique({ where: { id } });
  if (!deletionRequest) return apiError("NOT_FOUND", "Deletion request not found.");
  if (deletionRequest.completedAt) return apiError("CONFLICT", "This deletion request has already been completed.");

  await prisma.$transaction(async (tx) => {
    const members = await tx.familyMember.findMany({ where: { familyId: deletionRequest.familyId } });
    for (const member of members) {
      await tx.account.update({
        where: { id: member.accountId },
        data: {
          email: `deleted-${member.accountId}@deleted.invalid`,
          passwordHash: `deleted:${crypto.randomUUID()}`,
        },
      });
    }
    await tx.player.updateMany({
      where: { familyId: deletionRequest.familyId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    await tx.deletionRequest.update({ where: { id }, data: { completedAt: new Date() } });
  });

  await recordAudit({
    actorId: account.id,
    familyId: deletionRequest.familyId,
    action: "family.delete_request.complete",
    targetType: "deletion_request",
    targetId: id,
  });

  return NextResponse.json({ id, completedAt: new Date().toISOString() });
}
