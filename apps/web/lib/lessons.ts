import { z } from "zod";

// Mirrors the shape of entries in curriculum/lessons.json, which is what
// packages/db/seed.ts loads into lessons.content (jsonb). Keeping this schema
// here (not in packages/db) lets both the seed import and the API routes
// validate/parse the same shape without a cross-workspace dependency cycle.
export const LessonContentSchema = z.object({
  estimated_minutes: z.number().int().positive(),
  equipment: z.string(),
  environment: z.string(),
  prerequisites: z.array(z.string()),
  objective: z.string(),
  coach_audio_script: z.string(),
  parent_instructions: z.string(),
  coaching_cues: z.array(z.string()),
  setup: z.string(),
  steps: z.array(z.string()),
  measurement: z.string(),
  easier: z.string(),
  harder: z.string(),
  stop_conditions: z.string(),
  rep_dose: z.string(),
  evidence_refs: z.array(z.string()),
  video_asset_id: z.string().nullable(),
  video_status: z.string(),
  medical_claims: z.string(),
  rights_status: z.string(),
  // Optional, additive (references/design/README.md): a chapter-driven
  // lesson player for content that benefits from one — most of the 12
  // original curriculum drafts and the demo lesson don't set this, and
  // fall back to the plain play/pause + transcript LessonAudioPlayer.
  // Each chapter's narration is spoken on its own (not the single
  // coach_audio_script blob) so chapter navigation, captions, and the
  // checklist can all track actual playback position. checklist is
  // optional per chapter — only the chapters a lesson wants called out as
  // a technique point set one, matching the concept mockup where "Intro"
  // and "Practice Drill" have no checklist entry of their own.
  chapters: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        narration: z.string(),
        checklist: z
          .object({
            title: z.string(),
            description: z.string(),
            // Only set where handedness genuinely changes the cue (most
            // checklist text is already handedness-neutral); never a
            // substitute for an actual mirrored diagram, which this
            // prototype doesn't have — see the "missing production
            // assets" list in README.md.
            handednessNote: z.string().nullable().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  // A replaceable content record, never a hardcoded name in a component —
  // isPlaceholder is always true until a real, consenting instructor's
  // bio replaces it (no facial/voice cloning without that consent).
  instructor: z
    .object({
      name: z.string(),
      title: z.string(),
      isPlaceholder: z.boolean(),
    })
    .optional(),
});

export type LessonContent = z.infer<typeof LessonContentSchema>;
export type LessonChapter = NonNullable<LessonContent["chapters"]>[number];
export type LessonInstructor = NonNullable<LessonContent["instructor"]>;

export const LESSON_REVIEW_STATUSES = [
  "DRAFT_NOT_FOR_PUBLICATION",
  "EXPERT_REVIEWED",
  "PUBLISHED",
  "RETIRED",
] as const;
export type LessonReviewStatus = (typeof LESSON_REVIEW_STATUSES)[number];

export const LESSON_TRACKS = [
  "WELL",
  "THROW",
  "HIT",
  "INF",
  "OF",
  "CATCH",
  "RUN",
  "MOVE",
  "IQ",
  "MENTAL",
] as const;

interface LessonRow {
  id: string;
  version: string;
  title: string;
  track: string;
  skillBand: string;
  ageBands: unknown;
  content: unknown;
  reviewStatus: string;
  publishedAt: Date | null;
}

// A single shape for turning a DB row into an API-safe lesson payload. The
// caller decides which fields of `content` to include (the full coach script
// and parent instructions for a single-lesson view; a trimmed summary for a
// catalog list) — this just centralizes parsing lessons.content once.
export function parseLessonContent(content: unknown): LessonContent {
  return LessonContentSchema.parse(content);
}

export function lessonSummary(lesson: LessonRow) {
  const content = parseLessonContent(lesson.content);
  return {
    id: lesson.id,
    version: lesson.version,
    title: lesson.title,
    track: lesson.track,
    skillBand: lesson.skillBand,
    ageBands: lesson.ageBands,
    estimatedMinutes: content.estimated_minutes,
    equipment: content.equipment,
    objective: content.objective,
  };
}

export function lessonDetail(lesson: LessonRow) {
  const content = parseLessonContent(lesson.content);
  return {
    id: lesson.id,
    version: lesson.version,
    title: lesson.title,
    track: lesson.track,
    skillBand: lesson.skillBand,
    ageBands: lesson.ageBands,
    reviewStatus: lesson.reviewStatus,
    publishedAt: lesson.publishedAt,
    ...content,
  };
}
