import { describe, expect, it } from "vitest";
import { prisma } from "../index.ts";

describe("database schema (M0)", () => {
  it("round-trips a ruleset insert/read and keeps the unverified marker nullable", async () => {
    const organization = `TEST-${crypto.randomUUID()}`;
    const ruleset = await prisma.ruleset.create({
      data: {
        organization,
        division: "test-division",
        season: 2026,
        sourceUrl: "https://example.org/ruleset",
      },
    });

    expect(ruleset.verifiedAt).toBeNull();
    expect(ruleset.reviewedBy).toBeNull();

    await prisma.ruleset.delete({ where: { id: ruleset.id } });
  });

  it("rejects an out-of-range pitch count at the database level", async () => {
    const family = await prisma.family.create({
      data: { owner: { create: { email: `${crypto.randomUUID()}@example.com`, passwordHash: "x", role: "guardian" } } },
    });
    const player = await prisma.player.create({
      data: { familyId: family.id, nickname: "Test Player", ageBand: "9-12" },
    });

    await expect(
      prisma.throwingActivity.create({
        data: {
          playerId: player.id,
          guardianId: family.ownerId,
          occurredOn: new Date("2026-01-01"),
          activityType: "bullpen",
          pitchCount: 301,
        },
      }),
    ).rejects.toThrow();

    await prisma.player.delete({ where: { id: player.id } });
    await prisma.family.delete({ where: { id: family.id } });
    await prisma.account.delete({ where: { id: family.ownerId } });
  });

  it("rejects an unknown account role at the database level", async () => {
    await expect(
      prisma.account.create({
        data: { email: `${crypto.randomUUID()}@example.com`, passwordHash: "x", role: "not-a-real-role" },
      }),
    ).rejects.toThrow();
  });
});
