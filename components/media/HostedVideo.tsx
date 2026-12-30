"use client";

import type Hls from "hls.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/features/media/domain/media-reference";
import { VideoThumbnail } from "./VideoThumbnail";
import { createWatchTracker } from "./watch-tracker";

type Phase = "idle" | "loading" | "playing" | "preparing" | "problem";

export type HostedVideoProps = {
  versionId: string;
  title?: string;
  poster?: string;
  seconds?: number;
  resumeAt?: number;
  /** One continuous stretch that was really played, in whole seconds. */
  onWatched?: (from: number, to: number) => void;
  onProblem?: () => void;
  /** Play was pressed and the video is allowed; called once. */
  onStarted?: (at: number) => void;
};

async function requestLink(versionId: string) {
  const response = await fetch(`${mediaUrl(versionId)}/playback`, { cache: "no-store" });
  const body = await response.json().catch(() => ({})) as { status?: string; src?: string; hasCaptions?: boolean };
  if (response.status === 409 && body.status === "waiting") return "preparing" as const;
  if (!response.ok || !body.src) throw new Error("Video unavailable.");
  return { src: body.src, hasCaptions: body.hasCaptions === true };
}

/** The one player for uploaded video. Nothing is streamed until someone presses play. */
export function HostedVideo({ versionId, title, poster, seconds, resumeAt = 0, onWatched, onProblem, onStarted }: HostedVideoProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [hasCaptions, setHasCaptions] = useState(false);
  const element = useRef<HTMLVideoElement>(null);
  const stream = useRef<Hls | null>(null);
  const renewed = useRef(false);
  const started = useRef(false);
  const callbacks = useRef({ onWatched, onProblem, onStarted });
  useEffect(() => { callbacks.current = { onWatched, onProblem, onStarted }; });
  const [tracker] = useState(() => createWatchTracker((from, to) => callbacks.current.onWatched?.(from, to)));

  const fail = useCallback(() => {
    tracker.stop();
    stream.current?.destroy();
    stream.current = null;
    setPhase("problem");
    callbacks.current.onProblem?.();
  }, [tracker]);

  const play = useCallback(async (from: number) => {
    const video = element.current;
    if (!video) return;
    setPhase("loading");
    try {
      const link = await requestLink(versionId);
      if (link === "preparing") { setPhase("preparing"); return; }
      if (!started.current) { started.current = true; callbacks.current.onStarted?.(Math.floor(from)); }
      setHasCaptions(link.hasCaptions);
      stream.current?.destroy();
      stream.current = null;
      const { default: HlsPlayer } = await import("hls.js");
      // Safari plays these streams itself, with better battery life and AirPlay.
      const native = /Apple/.test(navigator.vendor) && video.canPlayType("application/vnd.apple.mpegurl") !== "";
      if (!native && HlsPlayer.isSupported()) {
        // Never fetch more picture than the frame can show.
        const hls = new HlsPlayer({ capLevelToPlayerSize: true, startPosition: from > 0 ? from : -1 });
        stream.current = hls;
        let recovered = false;
        hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); return; }
          // The link has run out after a long pause: ask once for a new one.
          if (data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR && !renewed.current) { renewed.current = true; void play(video.currentTime); return; }
          fail();
        });
        hls.loadSource(link.src);
        hls.attachMedia(video);
      } else {
        video.src = link.src;
        if (from > 0) video.addEventListener("loadedmetadata", () => { video.currentTime = from; }, { once: true });
      }
      setPhase("playing");
      // A browser may still want a press on its own play button.
      await video.play().catch(() => undefined);
      video.focus({ preventScroll: true });
    } catch { fail(); }
  }, [fail, versionId]);

  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden") tracker.flush(); };
    document.addEventListener("visibilitychange", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      tracker.stop();
      stream.current?.destroy();
      stream.current = null;
    };
  }, [tracker, versionId]);

  const name = title || "video";
  // Start again from the beginning when they'd nearly reached the end.
  const startAt = seconds && resumeAt >= seconds - 5 ? 0 : resumeAt;
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-black text-white">
      <video
        aria-label={title || "Lesson video"}
        className="h-full w-full object-contain"
        controls={phase === "playing"}
        onEnded={(event) => tracker.end(event.currentTarget.currentTime)}
        onError={() => { if (phase === "playing" && !stream.current) fail(); }}
        onPause={(event) => { if (event.currentTarget.ended) tracker.end(event.currentTarget.currentTime); else tracker.stop(); }}
        onSeeking={() => tracker.stop()}
        onTimeUpdate={(event) => { if (!event.currentTarget.paused && !event.currentTarget.seeking) tracker.tick(event.currentTarget.currentTime); }}
        playsInline
        preload="none"
        ref={element}
      >
        {hasCaptions ? <track default kind="captions" label="English" src={`${mediaUrl(versionId)}/captions`} srcLang="en" /> : null}
      </video>
      {phase === "playing" ? null : (
        <div className="absolute inset-0">
          <VideoThumbnail seconds={phase === "idle" ? seconds : undefined} src={poster} versionId={versionId} />
          {phase === "idle" || phase === "loading" ? (
            <button
              aria-label={phase === "loading" ? `Loading ${name}` : `Play ${name}`}
              className="absolute inset-0 grid place-items-center outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--ui-focus)]"
              disabled={phase === "loading"}
              onClick={() => void play(startAt)}
              type="button"
            >
              <span className={`grid size-16 place-items-center rounded-full bg-black/70 ${phase === "loading" ? "animate-pulse" : ""}`}>
                <svg aria-hidden="true" className="ml-1 size-7" fill="currentColor" viewBox="0 0 24 24"><path d="M6 4v16l14-8z" /></svg>
              </span>
            </button>
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-black/80 p-5 text-center" role="status">
              <div>
                <p className="font-bold">{phase === "preparing" ? "This video is still getting ready." : "Video unavailable."}</p>
                <p className="mt-1 text-sm">{phase === "preparing" ? "Try again in a few minutes." : "Check your connection, then try again."}</p>
                <button className="mt-3 rounded-full bg-white px-4 py-2 text-sm font-bold text-black" onClick={() => { renewed.current = false; void play(startAt); }} type="button">Try again</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
