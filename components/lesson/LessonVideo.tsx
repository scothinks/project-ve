"use client";

import { useState } from "react";
import { useLessonVideoProgress } from "@/components/lesson/LessonVideoProgress";
import { HostedVideo } from "@/components/media/HostedVideo";
import { captionsTranscript, parseCaptions } from "@/features/media/domain/captions";
import { mediaUrl, mediaVersionId } from "@/features/media/domain/media-reference";
import { videoClock, type LessonPageVideo } from "@/features/media/domain/video";
import type { VideoBlock } from "@/lib/lessons";

/** An uploaded video in a lesson, with its transcript and any watching rule. */
export function LessonVideo({ block }: { block: VideoBlock }) {
  const versionId = mediaVersionId(block.src);
  const progress = useLessonVideoProgress();
  const video = versionId && progress ? progress.video(versionId) : null;
  // Resume from where they were on arrival, not from each new report.
  const [arrival] = useState(video);
  const [problem, setProblem] = useState(false);
  const [error, setError] = useState("");
  if (!versionId || (progress?.known && !video)) {
    return <p className="rounded-[18px] border border-[var(--ui-border)] p-5 text-center text-sm" role="status">Video unavailable.</p>;
  }
  const unfinished = video?.required === true && !video.finished;

  async function finish(method: "transcript" | "problem") {
    setError("");
    try { await progress?.finishWithout(versionId!, method); }
    catch { setError("That couldn’t be saved. Check your connection, then try again."); }
  }

  return (
    <>
      <HostedVideo
        onProblem={() => setProblem(true)}
        onWatched={(from, to) => { setProblem(false); progress?.watched({ versionId, from, to }); }}
        onStarted={(at) => progress?.watched({ versionId, from: at, to: at })}
        poster={block.poster}
        resumeAt={arrival?.resumeAt}
        seconds={video?.seconds}
        title={block.title}
        versionId={versionId}
      />
      {block.caption ? <figcaption className="mt-2 text-center text-[11px] font-semibold text-[var(--ui-text-muted)]">{block.caption}</figcaption> : null}
      {video?.required ? (
        <p className="mt-3 text-sm font-semibold" role="status">
          {video.finished ? "You’ve finished this video." : video.watchedSeconds > 0
            ? `${videoClock(video.watchedSeconds)} of ${videoClock(video.seconds)} watched. We’ll remember where you got to.`
            : "Watch this video to finish the page."}
        </p>
      ) : null}
      {unfinished && progress?.unsaved ? (
        <p className="mt-2 text-sm" role="status">
          What you’ve watched hasn’t saved yet.{" "}
          <button className="font-bold text-[var(--ui-action)] underline" onClick={progress.retry} type="button">Try again</button>
        </p>
      ) : null}
      {unfinished && problem ? (
        <p className="mt-2 text-sm">
          If it still won’t play, you can{" "}
          <button className="font-bold text-[var(--ui-action)] underline" onClick={() => void finish("problem")} type="button">carry on without it</button>.
        </p>
      ) : null}
      {video?.hasCaptions ? <Transcript countsNow={unfinished && video.transcriptCounts} onRead={() => finish("transcript")} video={video} /> : null}
      {error ? <p className="mt-2 text-sm text-[var(--ui-danger)]" role="alert">{error}</p> : null}
    </>
  );
}

function Transcript({ countsNow, onRead, video }: { countsNow: boolean; onRead: () => Promise<void>; video: LessonPageVideo }) {
  const [paragraphs, setParagraphs] = useState<string[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  async function open() {
    if (paragraphs || state === "loading") return;
    setState("loading");
    try {
      const response = await fetch(`${mediaUrl(video.versionId)}/captions`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setParagraphs(captionsTranscript(parseCaptions(await response.text())));
      setState("idle");
    } catch { setState("failed"); }
  }
  return (
    <details className="mt-3 rounded-[14px] border border-[var(--ui-border-subtle)] px-4 py-3" onToggle={(event) => { if (event.currentTarget.open) void open(); }}>
      <summary className="cursor-pointer text-sm font-bold">{countsNow ? "Prefer to read? Open the transcript" : "Transcript"}</summary>
      {state === "loading" ? <p className="mt-3 text-sm" role="status">Loading the transcript…</p> : null}
      {state === "failed" ? <p className="mt-3 text-sm" role="alert">The transcript couldn’t load. <button className="font-bold underline" onClick={() => void open()} type="button">Try again</button></p> : null}
      {paragraphs ? (
        <div className="mt-3 space-y-3 text-[15px] leading-7">
          {paragraphs.map((text, index) => <p key={index}>{text}</p>)}
          {countsNow ? <button className="rounded-full border border-[var(--ui-border)] px-4 py-2 text-sm font-bold" onClick={() => void onRead()} type="button">I’ve read the transcript</button> : null}
        </div>
      ) : null}
    </details>
  );
}
