import { notFound } from "next/navigation";
import { DirectAdCard } from "@/components/ads/DirectAdCard";
import { LessonMenu } from "@/components/lesson/LessonMenu";
import { LessonPageCard } from "@/components/lesson/LessonPageLayout";
import { LessonContinue, LessonContinueNote, LessonVideoProgress } from "@/components/lesson/LessonVideoProgress";
import { AppHeader } from "@/components/navigation/AppHeader";
import { LearnerTopChrome } from "@/components/navigation/LearnerTopChrome";
import { ReferralCodeCapture } from "@/components/referrals/ReferralCodeCapture";
import { Button } from "@/components/ui/Button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import { createLearningRepository } from "@/features/app/repositories/learning";
import type { LessonPageVideo } from "@/features/media/domain/video";
import { withLoggedFallback } from "@/lib/app-errors";
import { getAdContentValueTags, getAdDecision, getLearnerAdSegments } from "@/lib/ads";
import { createSupabaseServerClient, getCurrentUserProfile } from "@/lib/supabase-server";

type LessonDeliveryPageProps = {
  courseHref?: string;
  lessonHref?: (pageNumber: number) => string;
  lessonId: string;
  quizHref?: string;
  refCode?: string;
  routePath?: string;
  pageParam?: string;
  organizationId?: string | null;
  programmeId?: string | null;
};

export async function LessonDeliveryPage({
  courseHref,
  lessonHref,
  lessonId,
  pageParam,
  quizHref,
  refCode,
  routePath,
  organizationId,
  programmeId,
}: LessonDeliveryPageProps) {
  const supabase = await createSupabaseServerClient();
  const learningRepository = createLearningRepository(supabase);
  const [detail, { user, profile }] = await Promise.all([
    learningRepository.getLesson(lessonId),
    getCurrentUserProfile(supabase),
  ]);

  if (!detail) {
    notFound();
  }

  const { lesson, course } = detail;
  if (lesson.pages.length === 0) {
    notFound();
  }

  const requestedPage = Number.parseInt(pageParam ?? "1", 10);
  const currentPageNumber = Number.isFinite(requestedPage)
    ? Math.min(Math.max(requestedPage, 1), lesson.pages.length)
    : 1;
  const page = lesson.pages[currentPageNumber - 1];
  if (!page) {
    notFound();
  }

  const isFirstPage = currentPageNumber === 1;
  const isLastPage = currentPageNumber === lesson.pages.length;
  const hasQuiz = lesson.quiz.questions.length > 0;
  const continueLabel = !isLastPage ? "Next" : hasQuiz ? "Take Quiz" : "Finish lesson";
  const resolvedCourseHref = courseHref ?? `/courses/${course.id}`;
  const makeLessonHref = lessonHref ?? ((pageNumber: number) => `/lessons/${lesson.id}?page=${pageNumber}`);
  const previousHref = makeLessonHref(currentPageNumber - 1);
  const nextHref = makeLessonHref(currentPageNumber + 1);
  const pageCover = page.coverImage ?? (isFirstPage ? lesson.coverImage : null);
  const rawDisplayName = profile?.display_name ?? "";
  const displayName = rawDisplayName && !rawDisplayName.includes("@") ? rawDisplayName : "Learner";
  const hasUploadedVideo = page.blocks.some((block) => block.type === "video" && block.hosted);
  const [contentValueTags, segmentKeys, videos] = await Promise.all([
    withLoggedFallback({
      context: {
        operation: "lesson.ads.content_value_tags",
        resourceId: lesson.id,
        userId: user?.id,
        metadata: { courseId: course.id },
      },
      fallback: [],
      promise: getAdContentValueTags(supabase, {
        courseId: course.id,
        lessonId: lesson.id,
      }),
    }),
    withLoggedFallback({
      context: {
        operation: "lesson.ads.segments",
        resourceId: lesson.id,
        userId: user?.id,
      },
      fallback: [],
      promise: getLearnerAdSegments(supabase, user?.id),
    }),
    // One read for every video on the page; pages without video skip it.
    hasUploadedVideo && supabase ? withLoggedFallback<LessonPageVideo[] | null>({
      context: { operation: "lesson.videos", resourceId: lesson.id, userId: user?.id, metadata: { pageId: page.id } },
      fallback: null,
      promise: Promise.resolve(supabase.rpc("lesson_page_videos", { p_lesson_id: lesson.id, p_page_id: page.id })).then(({ data, error }) => {
        if (error) throw error;
        return data as LessonPageVideo[];
      }),
    }) : null,
  ]);
  const footerAd = await withLoggedFallback({
    context: {
      operation: "lesson.ads.decision",
      resourceId: lesson.id,
      userId: user?.id,
      metadata: { courseId: course.id, pageId: page.id },
    },
    fallback: null,
    promise: getAdDecision(supabase, {
      placementKey: "lesson_footer_card",
      route: routePath ?? `/lessons/${lesson.id}`,
      userId: user?.id,
      courseId: course.id,
      courseCategory: course.category,
      lessonId: lesson.id,
      pageId: page.id,
      pageNumber: currentPageNumber,
      pageType: page.type,
      contentValueTags,
      segmentKeys,
    }),
  });

  const progressPercent = Math.round((currentPageNumber / lesson.pages.length) * 100);

  return (
    <main className="mobile-shell min-h-screen bg-[var(--ui-surface)]">
      {refCode ? <ReferralCodeCapture code={refCode} /> : null}
      {!organizationId ? (
        <div className="hidden lg:block">
          <LearnerTopChrome
            active="Lessons"
            avatarUrl={profile?.avatar_url}
            displayName={displayName}
            email={user?.email}
          />
        </div>
      ) : null}
      <AppHeader
        menu={
          <LessonMenu
            courseHref={resolvedCourseHref}
            currentPageNumber={currentPageNumber}
            lesson={lesson}
          />
        }
        title={lesson.title}
      />
      <LessonVideoProgress
        key={page.id}
        lessonId={lesson.id}
        organizationId={organizationId}
        pageId={page.id}
        programmeId={programmeId}
        videos={videos}
      >
      <section className="learner-page learner-page--spacious">
        <LessonPageCard
          blocks={page.blocks}
          coverImage={pageCover}
          pageNumber={currentPageNumber}
          pageType={page.type}
          subtitle={page.subtitle}
          title={page.title}
          totalPages={lesson.pages.length}
        />

        <div className="mx-auto mt-7 max-w-3xl">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--ui-text-muted)]">
            <span>Module Progress</span>
            <span className="text-[var(--ui-action)]">{progressPercent}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[color:color-mix(in_srgb,var(--ui-action)_10%,transparent)]">
            <div
              className="h-full rounded-full bg-[var(--ui-action)] transition-all duration-500 ease-in-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="mx-auto mt-6 grid max-w-3xl grid-cols-2 gap-3">
          {isFirstPage ? (
            <Button href={resolvedCourseHref} variant="outline">
              Course
            </Button>
          ) : (
            <Button className="gap-1.5" href={previousHref} variant="outline">
              <ChevronLeftIcon className="size-4" />
              Prev
            </Button>
          )}

          <LessonContinue label={continueLabel}>
            {isLastPage ? (
              <Button href={hasQuiz ? quizHref ?? `/quiz/${lesson.id}` : resolvedCourseHref}>{continueLabel}</Button>
            ) : (
              <Button className="gap-1.5" href={nextHref}>
                {continueLabel}
                <ChevronRightIcon className="size-4" />
              </Button>
            )}
          </LessonContinue>
        </div>
        <LessonContinueNote label={continueLabel} />

        <div className="mx-auto mt-8 max-w-3xl">
          <DirectAdCard ad={footerAd} />
        </div>
      </section>
      </LessonVideoProgress>
    </main>
  );
}
