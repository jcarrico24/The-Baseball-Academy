import { z } from "zod";
import { WEEKDAYS, isValidIsoDate } from "@/lib/dates";
import { LESSON_REVIEW_STATUSES } from "@/lib/lessons";
import { REVIEW_OUTCOMES } from "@/lib/publication";

// Minimum password length is an engineering default (not specified in the
// handoff docs) chosen for a reasonable MVP baseline; revisit at M6.
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(10).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const createFamilySchema = z.object({
  consentVersion: z.string().trim().min(1).max(40),
});

export const createConsentSchema = z.object({
  type: z.string().trim().min(1).max(60),
  version: z.string().trim().min(1).max(40),
  granted: z.literal(true),
});

export const AGE_BANDS = ["6-8", "9-12", "13-15", "16-18"] as const;

export const createPlayerSchema = z.object({
  nickname: z.string().trim().min(1).max(60),
  ageBand: z.enum(AGE_BANDS),
  rulesetId: z.string().uuid().nullable().optional(),
});

export const updatePreferencesSchema = z.object({
  positions: z.array(z.string().max(40)).max(20).optional(),
  equipment: z.array(z.string().max(40)).max(20).optional(),
  // Constrained to WEEKDAYS (not free text) because the planner (M3) maps
  // these directly onto calendar dates within a requested week.
  availableDays: z.array(z.enum(WEEKDAYS)).max(7).optional(),
  minutesPerSession: z.number().int().min(5).max(120).optional(),
});

// M3 — safety check-ins, throwing log, and the weekly planner.

const isoDate = z.string().refine(isValidIsoDate, "must be a valid YYYY-MM-DD date");

export const createCheckinSchema = z.object({
  activityType: z.string().trim().min(1).max(60),
  painFlag: z.boolean(),
  fatigueFlag: z.boolean(),
  // Default false rather than required: engineering/API_CONTRACT.md's body
  // is "pain/fatigue/heat/restriction booleans" but doesn't mark every one
  // mandatory, and most check-ins will have neither flagged.
  heatFlag: z.boolean().optional().default(false),
  medicalRestrictionFlag: z.boolean().optional().default(false),
});

export const THROWING_ACTIVITY_TYPES = ["game_pitching", "bullpen", "catching", "practice_throwing", "other"] as const;

export const createThrowingActivitySchema = z.object({
  occurredOn: isoDate,
  activityType: z.enum(THROWING_ACTIVITY_TYPES),
  // schema.sql's CHECK constraints, mirrored here so a bad value 400s before
  // it ever reaches the database.
  pitchCount: z.number().int().min(0).max(300).nullable().optional(),
  durationMinutes: z.number().int().min(0).max(480).nullable().optional(),
  intensity: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const generatePlanSchema = z.object({
  weekStart: isoDate,
  // Not in engineering/API_CONTRACT.md's `{weekStart}` body, and not backed
  // by any table in engineering/schema.sql (there is no team-schedule table
  // to invent one for) — passed per request instead so
  // TRAINING_ENGINE.md rule 6 ("avoid hard workouts on game days") has
  // something to act on. Defaults to none.
  gameDates: z.array(isoDate).max(7).optional().default([]),
});

export const recordPlanItemResultSchema = z.object({
  outcome: z.record(z.string(), z.unknown()).default({}),
  completed: z.literal(true),
});

// M5 — admin content workflow.

export const reviewLessonSchema = z.object({
  outcome: z.enum(REVIEW_OUTCOMES),
  reviewerQualification: z.string().trim().min(1).max(300),
  comments: z.string().trim().max(2000).nullable().optional(),
  requestedStatus: z.enum(LESSON_REVIEW_STATUSES),
});

// accessStatus has no fixed vocabulary anywhere in the handoff docs
// (schema.sql declares it free text, and the only seeded value is
// "unreviewed" — see packages/db/seed.ts's comment on why) so this stays a
// free-text field rather than an invented enum that would misrepresent it.
export const addLessonEvidenceSchema = z.object({
  sourceUrl: z.string().trim().url().max(500),
  sourceTitle: z.string().trim().min(1).max(300),
  sourceType: z.string().trim().min(1).max(60),
  accessStatus: z.string().trim().min(1).max(60),
  claim: z.string().trim().min(1).max(500),
  evidenceGrade: z.string().trim().max(60).nullable().optional(),
});

// M7 — pilot feedback. Categories mirror engineering/schema.sql's CHECK
// constraint on pilot_feedback.category.
export const FEEDBACK_CATEGORIES = ["usability", "comprehension", "content", "technical", "other"] as const;

export const submitFeedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  playerId: z.string().trim().uuid().nullable().optional(),
  understoodInstructions: z.boolean().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  message: z.string().trim().min(1).max(2000),
});
