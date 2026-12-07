import { prisma } from "@baseball-academy/db";

interface AuditInput {
  actorId: string | null;
  familyId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
}

// engineering/API_CONTRACT.md: "Audit consent, profile changes, exports,
// deletions, overrides, and staff access." Failing to write an audit row
// should never fail the request it's logging, so errors are swallowed here
// (and surfaced to the server log) rather than thrown.
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        actorId: input.actorId,
        familyId: input.familyId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to record audit event", input, error);
  }
}
