import { prisma } from "@baseball-academy/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonChapterPlayer } from "@/app/_components/lesson-chapter-player";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { type LessonReviewStatus, lessonDetail } from "@/lib/lessons";
import { type StaffRole, availableActions } from "@/lib/publication";
import { AddEvidenceForm } from "./_components/add-evidence-form";
import { ReviewActionForm } from "./_components/review-action-form";

export default async function AdminLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (!isStaffAccount(account)) notFound();

  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      evidence: { include: { source: true } },
      reviews: { include: { reviewer: true }, orderBy: { reviewedAt: "desc" } },
    },
  });
  if (!lesson) notFound();

  const detail = lessonDetail(lesson);

  return (
    <main className="page">
      <p>
        <Link href="/admin/lessons">&larr; Back to review queue</Link>
      </p>
      <h1>{detail.title}</h1>
      <p className="muted">
        {detail.id} · v{detail.version} · {detail.reviewStatus}
      </p>

      <section className="card">
        <p>
          <strong>Objective:</strong> {detail.objective}
        </p>
        <p>
          <strong>Rights status:</strong> {detail.rights_status}
        </p>
        <p>
          <strong>Video status:</strong> {detail.video_status}
        </p>
        <p>
          <strong>Medical claims:</strong> {detail.medical_claims}
        </p>
        <p>
          <strong>Rep dose:</strong> {detail.rep_dose}
        </p>
      </section>

      <section>
        <h2>Coach audio script</h2>
        <p>{detail.coach_audio_script}</p>
      </section>

      {detail.chapters && detail.chapters.length > 0 ? (
        <section>
          <h2>Lesson player preview</h2>
          <p className="muted">
            This is what a guardian would see if this lesson were published — review it here before approving.
          </p>
          <LessonChapterPlayer chapters={detail.chapters} instructor={detail.instructor} />
        </section>
      ) : null}

      <section>
        <h2>Evidence links</h2>
        {lesson.evidence.length === 0 ? (
          <p className="muted">No evidence sources linked yet.</p>
        ) : (
          <ul>
            {lesson.evidence.map((link) => (
              <li key={`${link.sourceId}-${link.claim}`}>
                <strong>{link.claim}</strong> — {link.source.title} (
                {link.source.accessStatus}){link.evidenceGrade ? `, grade: ${link.evidenceGrade}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Review history</h2>
        {lesson.reviews.length === 0 ? (
          <p className="muted">No reviews recorded yet.</p>
        ) : (
          <ul>
            {lesson.reviews.map((review) => (
              <li key={review.id}>
                <strong>{review.outcome}</strong> by {review.reviewer.email} ({review.reviewerQualification}) on{" "}
                {review.reviewedAt.toLocaleDateString()}
                {review.comments ? ` — ${review.comments}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Submit a review</h2>
        <ReviewActionForm
          lessonId={lesson.id}
          availableActions={availableActions(lesson.reviewStatus as LessonReviewStatus, account.role as StaffRole)}
        />
      </section>

      <section>
        <h2>Add an evidence link</h2>
        <AddEvidenceForm lessonId={lesson.id} />
      </section>
    </main>
  );
}
