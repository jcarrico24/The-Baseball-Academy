import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Prisma, prisma } from "./src/index.ts";

const scrypt = promisify(scryptCallback);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// M0 seed data is deliberately minimal and non-authoritative: it only proves
// migrations + the client work end to end. It must not assert any pitching
// rest limit, medical rule, or coaching claim as true — those require the
// review workflow described in references/EVIDENCE_AND_REVIEW_REGISTER.md
// (see also engineering/TRAINING_ENGINE.md, rule 4: unknown ruleset => do not
// schedule pitching).

// Duplicated from apps/web/lib/auth/password.ts rather than imported: this
// package can't depend on the web app (that would be a cycle — apps/web
// already depends on @baseball-academy/db), and it's a handful of lines.
// Produces the same "salt:hash" hex format so a seeded account can actually
// log in through the normal /auth/login route.
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

interface CurriculumLesson {
  id: string;
  version: string;
  title: string;
  track: string;
  skill_band: string;
  age_bands: string[];
  review_status: string;
  [key: string]: unknown;
}

// Everything in curriculum/lessons.json beyond the columns lessons has of its
// own goes into the jsonb `content` column as-is (see apps/web/lib/lessons.ts
// for the shape the app reads back out of it).
function lessonContentOf(lesson: CurriculumLesson): Prisma.InputJsonValue {
  const { id, version, title, track, skill_band, age_bands, review_status, ...content } = lesson;
  return content as Prisma.InputJsonValue;
}

const EVIDENCE_SOURCES = [
  {
    url: "https://www.mlb.com/pitch-smart/pitching-guidelines",
    title: "MLB Pitch Smart — pitching guidelines",
    sourceType: "guideline",
  },
  {
    url: "https://usabdevelops.com/",
    title: "USA Baseball Develops",
    sourceType: "guideline",
  },
  {
    url: "https://www.nsca.com/about-us/position-statements/youth-training-and-long-term-athletic-development/long-term-athletic-development-position-statement/",
    title: "NSCA youth long-term athletic development position statement",
    sourceType: "position_statement",
  },
  {
    url: "https://www.cdc.gov/heads-up/",
    title: "CDC HEADS UP — concussion recognition and return-to-play",
    sourceType: "guideline",
  },
  {
    url: "https://www.ftc.gov/business-guidance/privacy-security/childrens-privacy",
    title: "FTC Children's Privacy (COPPA)",
    sourceType: "regulatory",
  },
  {
    url: "https://www.healthychildren.org/",
    title: "AAP HealthyChildren — sports nutrition",
    sourceType: "guideline",
  },
  {
    url: "https://www.littleleague.org/playing-rules/",
    title: "Little League playing rules",
    sourceType: "ruleset",
  },
];

// The one lesson in this codebase that is PUBLISHED rather than
// DRAFT_NOT_FOR_PUBLICATION. M2 requires "a separate explicitly approved demo
// lesson for non-public prototype" so the catalog/viewer has something real
// to show without exposing any of the 12 unreviewed curriculum drafts. To
// keep the no-invented-coaching-evidence / no-medical-advice constraint
// airtight, its content is deliberately *knowledge only* (naming parts of a
// baseball field) — nothing about technique, dosage, or physical risk, so
// there is no coaching or medical claim to fabricate evidence for in the
// first place.
const DEMO_LESSON: CurriculumLesson = {
  id: "DEMO-ORIENT-001",
  version: "0.1.0",
  title: "Know the baseball diamond",
  track: "IQ",
  skill_band: "Foundation",
  age_bands: ["6-8", "9-12", "13-15", "16-18"],
  estimated_minutes: 6,
  equipment: "None needed — this is a knowledge lesson",
  environment: "Anywhere quiet enough to talk and listen",
  prerequisites: ["guardian consent"],
  objective: "Name the main areas and positions on a baseball diamond.",
  coach_audio_script:
    "Coach: Let's look at the diamond. Home plate, first base, second base, third base — that's the infield. Beyond the infield is the outfield: left field, center field, and right field. The pitcher stands on the mound in the middle. Can you point to each one?",
  parent_instructions:
    "Parent: This is a vocabulary lesson, not a physical drill — no equipment or practice space needed. Ask your player to name each part back to you.",
  coaching_cues: ["Infield vs outfield", "name each base", "find the mound."],
  setup: "No setup required; a diagram or a real field both work.",
  steps: [
    "Guardian reads or plays the audio with the player",
    "Player points to or names each area",
    "Player repeats the names without help",
    "Guardian asks what they learned",
  ],
  measurement: "Player can name all four bases, the outfield's three areas, and the mound without help.",
  easier: "Point to a picture or real field while naming each part.",
  harder: "Name each part without looking at a diagram.",
  stop_conditions: "None — this is a knowledge lesson with no physical activity.",
  rep_dose: "Not applicable; this is a knowledge lesson, not a dosed physical activity.",
  evidence_refs: [],
  video_asset_id: null,
  video_status: "none needed — audio and text only",
  review_status: "PUBLISHED",
  medical_claims: "none",
  rights_status: "original script",
};

// Prototype-only privileged accounts so there's an admin/reviewer login to
// exercise the M2 admin-only draft review and the M5 publication workflow
// without a separate account-provisioning flow (none is specified anywhere
// in the handoff docs). Passwords are overridable via env and are not meant
// for anything beyond local dev/CI — rotate or remove before any real
// deployment.
const PROTOTYPE_STAFF_ACCOUNTS = [
  { email: "admin@prototype.local", role: "admin", passwordEnv: "SEED_ADMIN_PASSWORD", fallback: "prototype-admin-only-dev-pw" },
  { email: "reviewer@prototype.local", role: "reviewer", passwordEnv: "SEED_REVIEWER_PASSWORD", fallback: "prototype-reviewer-only-dev-pw" },
] as const;

async function main() {
  for (const source of EVIDENCE_SOURCES) {
    const existing = await prisma.evidenceSource.findFirst({ where: { url: source.url } });
    if (existing) continue;
    await prisma.evidenceSource.create({
      data: {
        url: source.url,
        title: source.title,
        sourceType: source.sourceType,
        // Seeded as a starting point only; EVIDENCE_AND_REVIEW_REGISTER.md is
        // explicit that linking a source is not a claim it has been fully
        // reviewed. reviewedAt stays null until a qualified reviewer signs off.
        accessStatus: "unreviewed",
      },
    });
  }

  // An intentionally unverified ruleset placeholder: this is what the
  // training engine's "unknown ruleset" branch should see and refuse to
  // schedule pitching against (no real age/division pitch-count values are
  // invented here or anywhere in this codebase).
  await prisma.ruleset.upsert({
    where: {
      organization_division_season: {
        organization: "UNVERIFIED",
        division: "UNVERIFIED",
        season: new Date().getFullYear(),
      },
    },
    update: {},
    create: {
      organization: "UNVERIFIED",
      division: "UNVERIFIED",
      season: new Date().getFullYear(),
      sourceUrl: "https://www.mlb.com/pitch-smart/pitching-guidelines",
      verifiedAt: null,
      reviewedBy: null,
    },
  });

  // Staff accounts for the admin/reviewer flows. Idempotent: skip if already
  // present so re-running seed doesn't rotate an in-use password.
  const staffByEmail = new Map<string, { id: string }>();
  for (const staff of PROTOTYPE_STAFF_ACCOUNTS) {
    const existing = await prisma.account.findUnique({ where: { email: staff.email } });
    if (existing) {
      staffByEmail.set(staff.email, existing);
      continue;
    }
    const passwordHash = await hashPassword(process.env[staff.passwordEnv] ?? staff.fallback);
    const created = await prisma.account.create({
      data: { email: staff.email, passwordHash, role: staff.role },
    });
    staffByEmail.set(staff.email, created);
  }
  const reviewerAccount = staffByEmail.get("reviewer@prototype.local")!;

  // The 12 unreviewed curriculum drafts, imported verbatim from
  // curriculum/lessons.json — their content is not altered here, only
  // stored. Every one keeps the DRAFT_NOT_FOR_PUBLICATION status the file
  // already gives it; nothing promotes them to visible-in-catalog.
  const curriculumRaw = await readFile(path.join(__dirname, "../../curriculum/lessons.json"), "utf-8");
  const curriculumLessons: CurriculumLesson[] = JSON.parse(curriculumRaw);

  for (const lesson of [...curriculumLessons, DEMO_LESSON]) {
    await prisma.lesson.upsert({
      where: { id: lesson.id },
      update: {},
      create: {
        id: lesson.id,
        version: lesson.version,
        title: lesson.title,
        track: lesson.track,
        skillBand: lesson.skill_band,
        ageBands: lesson.age_bands,
        content: lessonContentOf(lesson),
        reviewStatus: lesson.review_status,
        publishedAt: lesson.review_status === "PUBLISHED" ? new Date() : null,
      },
    });
  }

  // Documents *why* the demo lesson is live: not a fabricated clinical or
  // coaching sign-off, but an explicit engineering decision, recorded the
  // same way a real review would be (lesson_reviews), with that distinction
  // spelled out in reviewerQualification so it can never be mistaken for one.
  const existingDemoReview = await prisma.lessonReview.findFirst({ where: { lessonId: DEMO_LESSON.id } });
  if (!existingDemoReview) {
    await prisma.lessonReview.create({
      data: {
        lessonId: DEMO_LESSON.id,
        reviewerId: reviewerAccount.id,
        reviewerQualification:
          "prototype maintainer explicit override — not a licensed coaching or medical review; content is field-vocabulary only, with no technique, dosage, or medical claim to review",
        outcome: "approved_for_non_public_prototype",
        comments:
          "Published only so the M2 catalog/viewer has one real, non-draft lesson to show; the 12 curriculum lessons stay DRAFT_NOT_FOR_PUBLICATION pending the real review workflow in references/EVIDENCE_AND_REVIEW_REGISTER.md.",
      },
    });
  }

  const [evidenceCount, rulesetCount, lessonCount, staffCount] = await Promise.all([
    prisma.evidenceSource.count(),
    prisma.ruleset.count(),
    prisma.lesson.count(),
    prisma.account.count({ where: { role: { in: ["admin", "reviewer"] } } }),
  ]);
  console.log(
    `Seed complete: ${evidenceCount} evidence source(s), ${rulesetCount} ruleset(s), ${lessonCount} lesson(s), ${staffCount} staff account(s).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
