import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, getOwnedFamily } from "@/lib/guards";
import { apiError, isSameOrigin } from "@/lib/http";

// POST /api/v1/families/:id/delete-request — engineering/API_CONTRACT.md:
// "request receipt | owner". This only records the request (schema.sql's
// deletion_requests table exists for exactly this) — carrying it out is a
// separate, admin-only step (POST /admin/deletion-requests/:id/complete),
// so a family's data isn't gone before anyone has reviewed the request.
// Idempotent: a second request while one is already pending returns the
// existing one rather than creating a duplicate.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const family = await getOwnedFamily(account.id, familyId);
  if (!family) return apiError("NOT_FOUND", "Family not found.");

  const existing = await prisma.deletionRequest.findFirst({ where: { familyId, completedAt: null } });
  if (existing) {
    return NextResponse.json({ id: existing.id, requestedAt: existing.requestedAt, status: "pending" });
  }

  const created = await prisma.deletionRequest.create({ data: { familyId, requestedBy: account.id } });
  await recordAudit({
    actorId: account.id,
    familyId,
    action: "family.delete_request.create",
    targetType: "deletion_request",
    targetId: created.id,
  });

  return NextResponse.json({ id: created.id, requestedAt: created.requestedAt, status: "pending" }, { status: 201 });
}
