-- CreateTable
CREATE TABLE "pilot_feedback" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL,
    "submitted_by" UUID NOT NULL,
    "player_id" UUID,
    "category" TEXT NOT NULL,
    "understood_instructions" BOOLEAN,
    "rating" INTEGER,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pilot_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pilot_feedback_family_id_created_at_idx" ON "pilot_feedback"("family_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "pilot_feedback" ADD CONSTRAINT "pilot_feedback_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pilot_feedback" ADD CONSTRAINT "pilot_feedback_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pilot_feedback" ADD CONSTRAINT "pilot_feedback_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CHECK constraints mirroring engineering/schema.sql (see the init
-- migration's comment on why these are added directly in SQL).
ALTER TABLE "pilot_feedback" ADD CONSTRAINT "pilot_feedback_category_check"
    CHECK ("category" IN ('usability', 'comprehension', 'content', 'technical', 'other'));

ALTER TABLE "pilot_feedback" ADD CONSTRAINT "pilot_feedback_rating_check"
    CHECK ("rating" BETWEEN 1 AND 5);
