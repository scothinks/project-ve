"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { LessonPageProgressMarker } from "@/components/lesson/LessonPageProgressMarker";
import { Button } from "@/components/ui/Button";
import type { LessonPageVideo } from "@/features/media/domain/video";

type LessonVideoProgressValue = {
  video: (versionId: string) => LessonPageVideo | null;
  known: boolean;
  waiting: LessonPageVideo[];
  watched: (versionId: string, from: number, to: number) => void;
  finishWithout: (versionId: string, method: "transcript" | "problem") => Promise<void>;
};

const LessonVideoProgressContext = createContext<LessonVideoProgressValue | null>(null);

/** Null in previews, where nothing is recorded and nothing is held back. */
export function useLessonVideoProgress() {
  return useContext(LessonVideoProgressContext);
}

type Props = {
  children: ReactNode;
  lessonId: string;
  organizationId?: string | null;
  pageId: string;
  programmeId?: string | null;
  /** Null when the list couldn't be read: videos then play without a rule. */
  videos: LessonPageVideo[] | null;
};

/**
 * Holds what this page's videos need. The server decides what counts and
 * whether the page may finish; this only shows it.
 */
export function LessonVideoProgress({ children, lessonId, organizationId, pageId, programmeId, videos: initial }: Props) {
  const [videos, setVideos] = useState(initial ?? []);
  const unsent = useRef<{ versionId: string; from: number; to: number }[]>([]);
  const sending = useRef(false);

  const post = useCallback(async (body: Record<string, unknown>) => {
    const response = await fetch("/api/lesson-progress/video", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, pageId, ...body }),
    });
    // Signed-out visitors can watch, but there is no progress to keep.
    if (response.status >= 500) throw new Error("Progress was not saved.");
    return response.ok ? await response.json() as { watchedSeconds?: number; finished?: boolean } : null;
  }, [lessonId, pageId]);

  const apply = useCallback((versionId: string, result: { watchedSeconds?: number; finished?: boolean } | null) => {
    if (!result) return;
    setVideos((current) => current.map((video) => video.versionId === versionId
      ? { ...video, watchedSeconds: result.watchedSeconds ?? video.watchedSeconds, finished: video.finished || result.finished === true } : video));
  }, []);

  const watched = useCallback((versionId: string, from: number, to: number) => {
    const queue = unsent.current;
    const previous = queue.at(-1);
    if (previous && previous.versionId === versionId && previous.to === from && !(sending.current && queue.length === 1)) previous.to = to;
    else queue.push({ versionId, from, to });
    if (sending.current) return;
    sending.current = true;
    void (async () => {
      try {
        while (queue.length) { const next = { ...queue[0] }; const result = await post(next); queue.shift(); apply(next.versionId, result); }
      } catch { /* Kept, and sent with the next stretch. */ }
      finally { sending.current = false; }
    })();
  }, [apply, post]);

  const finishWithout = useCallback(async (versionId: string, method: "transcript" | "problem") => {
    const result = await post({ versionId, method });
    if (!result) throw new Error("Progress was not saved.");
    apply(versionId, result);
  }, [apply, post]);

  const value = useMemo<LessonVideoProgressValue>(() => ({
    video: (versionId) => videos.find((video) => video.versionId === versionId) ?? null,
    known: initial !== null,
    waiting: videos.filter((video) => video.required && !video.finished),
    watched, finishWithout,
  }), [finishWithout, initial, videos, watched]);

  return (
    <LessonVideoProgressContext.Provider value={value}>
      {value.waiting.length === 0
        ? <LessonPageProgressMarker lessonId={lessonId} organizationId={organizationId} pageId={pageId} programmeId={programmeId} />
        : null}
      {children}
    </LessonVideoProgressContext.Provider>
  );
}

/** Shows the way forward, or why it isn't open yet. */
export function LessonContinue({ children, label }: { children: ReactNode; label: string }) {
  const waiting = useLessonVideoProgress()?.waiting ?? [];
  if (!waiting.length) return children;
  return <Button aria-describedby="lesson-video-needed" disabled type="button">{label}</Button>;
}

export function LessonContinueNote({ label }: { label: string }) {
  const waiting = useLessonVideoProgress()?.waiting ?? [];
  if (!waiting.length) return null;
  const readingCounts = waiting.every((video) => video.transcriptCounts);
  return (
    <p className="mx-auto mt-3 max-w-3xl text-center text-sm text-[var(--ui-text-muted)]" id="lesson-video-needed">
      “{label}” unlocks when you’ve watched the {waiting.length > 1 ? "videos" : "video"}{readingCounts ? " or read the transcript" : ""}.
    </p>
  );
}
