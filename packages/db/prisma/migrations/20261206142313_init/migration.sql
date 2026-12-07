-- Required for gen_random_uuid() used as the default for every primary key below.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- CreateTable
CREATE TABLE "accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "families" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "families_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_members" (
    "family_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "member_role" TEXT NOT NULL,

    CONSTRAINT "family_members_pkey" PRIMARY KEY ("family_id","account_id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "consent_type" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "ip_hash" TEXT,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rulesets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization" TEXT NOT NULL,
    "division" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "source_url" TEXT NOT NULL,
    "verified_at" TIMESTAMPTZ(6),
    "reviewed_by" UUID,

    CONSTRAINT "rulesets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL,
    "nickname" TEXT NOT NULL,
    "age_band" TEXT NOT NULL,
    "ruleset_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_preferences" (
    "player_id" UUID NOT NULL,
    "positions" JSONB NOT NULL DEFAULT '[]',
    "equipment" JSONB NOT NULL DEFAULT '[]',
    "available_days" JSONB NOT NULL DEFAULT '[]',
    "minutes_per_session" INTEGER NOT NULL DEFAULT 25,

    CONSTRAINT "player_preferences_pkey" PRIMARY KEY ("player_id")
);

-- CreateTable
CREATE TABLE "safety_checkins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "player_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "activity_type" TEXT NOT NULL,
    "pain_flag" BOOLEAN NOT NULL,
    "fatigue_flag" BOOLEAN NOT NULL,
    "heat_flag" BOOLEAN NOT NULL DEFAULT false,
    "medical_restriction_flag" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "safety_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "throwing_activity" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "player_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "occurred_on" DATE NOT NULL,
    "activity_type" TEXT NOT NULL,
    "pitch_count" INTEGER,
    "duration_minutes" INTEGER,
    "intensity" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "throwing_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "skill_band" TEXT NOT NULL,
    "age_bands" JSONB NOT NULL,
    "content" JSONB NOT NULL,
    "review_status" TEXT NOT NULL,
    "published_at" TIMESTAMPTZ(6),

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_sources" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "access_status" TEXT NOT NULL,
    "reviewed_at" TIMESTAMPTZ(6),
    "limitations" TEXT,

    CONSTRAINT "evidence_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_evidence" (
    "lesson_id" TEXT NOT NULL,
    "source_id" UUID NOT NULL,
    "claim" TEXT NOT NULL,
    "evidence_grade" TEXT,

    CONSTRAINT "lesson_evidence_pkey" PRIMARY KEY ("lesson_id","source_id","claim")
);

-- CreateTable
CREATE TABLE "lesson_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lesson_id" TEXT NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "reviewer_qualification" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "comments" TEXT,
    "reviewed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "player_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "generated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_id" UUID NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "scheduled_on" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'planned',

    CONSTRAINT "plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_item_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "outcome" JSONB NOT NULL DEFAULT '{}',
    "completed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_id" UUID,
    "family_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deletion_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_email_key" ON "accounts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "rulesets_organization_division_season_key" ON "rulesets"("organization", "division", "season");

-- CreateIndex
CREATE INDEX "players_family_id_idx" ON "players"("family_id");

-- CreateIndex
CREATE INDEX "safety_checkins_player_id_created_at_idx" ON "safety_checkins"("player_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "throwing_activity_player_id_occurred_on_idx" ON "throwing_activity"("player_id", "occurred_on");

-- CreateIndex
CREATE UNIQUE INDEX "training_plans_player_id_week_start_key" ON "training_plans"("player_id", "week_start");

-- AddForeignKey
ALTER TABLE "families" ADD CONSTRAINT "families_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rulesets" ADD CONSTRAINT "rulesets_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_ruleset_id_fkey" FOREIGN KEY ("ruleset_id") REFERENCES "rulesets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_preferences" ADD CONSTRAINT "player_preferences_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_checkins" ADD CONSTRAINT "safety_checkins_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_checkins" ADD CONSTRAINT "safety_checkins_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "throwing_activity" ADD CONSTRAINT "throwing_activity_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "throwing_activity" ADD CONSTRAINT "throwing_activity_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_evidence" ADD CONSTRAINT "lesson_evidence_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_evidence" ADD CONSTRAINT "lesson_evidence_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "evidence_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_reviews" ADD CONSTRAINT "lesson_reviews_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_reviews" ADD CONSTRAINT "lesson_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_plans" ADD CONSTRAINT "training_plans_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "training_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_results" ADD CONSTRAINT "session_results_plan_item_id_fkey" FOREIGN KEY ("plan_item_id") REFERENCES "plan_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_results" ADD CONSTRAINT "session_results_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_results" ADD CONSTRAINT "session_results_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CHECK constraints mirroring engineering/schema.sql.
-- These are enforced at the database level even though Prisma's schema
-- language cannot express CHECK constraints directly.
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_role_check"
    CHECK ("role" IN ('guardian', 'admin', 'reviewer'));

ALTER TABLE "family_members" ADD CONSTRAINT "family_members_member_role_check"
    CHECK ("member_role" IN ('owner', 'guardian'));

ALTER TABLE "players" ADD CONSTRAINT "players_age_band_check"
    CHECK ("age_band" IN ('6-8', '9-12', '13-15', '16-18'));

ALTER TABLE "player_preferences" ADD CONSTRAINT "player_preferences_minutes_per_session_check"
    CHECK ("minutes_per_session" BETWEEN 5 AND 120);

ALTER TABLE "throwing_activity" ADD CONSTRAINT "throwing_activity_activity_type_check"
    CHECK ("activity_type" IN ('game_pitching', 'bullpen', 'catching', 'practice_throwing', 'other'));

ALTER TABLE "throwing_activity" ADD CONSTRAINT "throwing_activity_pitch_count_check"
    CHECK ("pitch_count" BETWEEN 0 AND 300);

ALTER TABLE "throwing_activity" ADD CONSTRAINT "throwing_activity_duration_minutes_check"
    CHECK ("duration_minutes" BETWEEN 0 AND 480);

ALTER TABLE "lessons" ADD CONSTRAINT "lessons_review_status_check"
    CHECK ("review_status" IN ('DRAFT_NOT_FOR_PUBLICATION', 'EXPERT_REVIEWED', 'PUBLISHED', 'RETIRED'));

-- SECURITY: the application DB user must not have unrestricted cross-family
-- access. Enforce tenant isolation with scoped server-side queries (every
-- query filtered by the caller's family/guardian) and cover it with IDOR
-- tests (see M1). Never expose a direct DB connection to clients.
