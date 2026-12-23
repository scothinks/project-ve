"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_MAX_VIDEO_SECONDS, VIDEO_FILE_ACCEPT, videoFileProblem, videoLength, videoPackPrice } from "@/features/media/domain/video";
import { cn } from "@/lib/utils";
import { useVideoUploads, useVideoWorkspace, type VideoUploadTarget } from "./VideoUploadsProvider";

/** Null when this browser can't open the format; the server still measures it. */
function readLength(file: File) {
  return new Promise<number | null>((resolve) => {
    const video = document.createElement("video");
    const address = URL.createObjectURL(file);
    const done = (value: number | null) => { clearTimeout(timer); video.removeAttribute("src"); URL.revokeObjectURL(address); resolve(value); };
    const timer = setTimeout(() => done(null), 8_000);
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null);
    video.onerror = () => done(null);
    video.src = address;
  });
}

export function VideoUploadPanel({ onStarted, target }: {
  onStarted: (video: { url: string; assetVersionId: string }) => void;
  target: VideoUploadTarget;
}) {
  const { start } = useVideoUploads();
  const { workspace, error: workspaceError, reload } = useVideoWorkspace();
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState("");
  // Space changes as people upload, so ask again each time the panel opens.
  useEffect(() => { reload().catch(() => undefined); }, [reload]);
  const space = workspace?.space ?? null;
  const full = space !== null && space.leftSeconds <= 0;

  async function choose(file: File | undefined) {
    if (!file || busy) return;
    if (!rights) { setProblem("Confirm you have permission to use this video first."); return; }
    setProblem(""); setBusy(true);
    try {
      const measured = await readLength(file);
      const reason = videoFileProblem(file, measured, space);
      if (reason) { setProblem(reason); return; }
      // Unknown length: hold as much as could be needed, then keep only the real length.
      const longest = Math.min(space?.maxVideoSeconds ?? DEFAULT_MAX_VIDEO_SECONDS, space?.leftSeconds ?? DEFAULT_MAX_VIDEO_SECONDS);
      onStarted(await start(file, measured ?? longest, target));
    } catch (error) { setProblem(error instanceof Error ? error.message : "The upload couldn’t start. Try again."); }
    finally { setBusy(false); }
  }

  if (workspaceError && !workspace) return <p role="alert" className="text-sm">{workspaceError}</p>;
  if (!workspace) return <p role="status" className="text-sm">Checking your video space…</p>;
  if (!workspace.configured) return <p className="rounded-[14px] border p-4 text-sm">Video uploads aren’t set up yet. You can still reuse a video from the library or paste a link.</p>;
  if (full) return (
    <div className="space-y-2 rounded-[14px] border border-[var(--ui-border-subtle)] p-4 text-sm">
      <p className="font-bold">{space.totalSeconds > 0 ? "Your video space is full" : "Add video to your workspace"}</p>
      {space.totalSeconds > 0 ? <p>Published videos keep playing as normal. You can reuse a video from the library or delete one you no longer need.</p> : null}
      <p>{videoPackPrice(space.pack)}. {workspace.canManage ? <><Link className="font-bold underline" href="/support">Contact us</Link> to add hours.</> : "Ask an admin to add hours."}</p>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <label className="flex gap-2 text-sm">
        <input checked={rights} onChange={(event) => { setRights(event.target.checked); setProblem(""); }} type="checkbox" />
        I have permission to use this video in Project VE.
      </label>
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-[18px] border-[1.5px] border-dashed border-[var(--ui-border-subtle)] bg-[var(--ui-surface-soft)] p-7 text-center focus-within:border-[var(--ui-focus)]",
          dragging && "border-[var(--ui-action)]", busy && "pointer-events-none opacity-60",
        )}
        onDragLeave={() => setDragging(false)}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void choose(event.dataTransfer.files[0]); }}
      >
        <span className="text-sm font-extrabold text-[var(--ui-action)]">{busy ? "Checking the video…" : "Drop a video, or choose a file"}</span>
        <span className="text-xs text-[var(--ui-text-muted)]">MP4, MOV or WebM</span>
        <input
          accept={VIDEO_FILE_ACCEPT}
          className="sr-only"
          disabled={busy}
          onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void choose(file); }}
          type="file"
        />
      </label>
      <p className="text-xs text-[var(--ui-text-muted)]">
        Up to {videoLength(space?.maxVideoSeconds ?? DEFAULT_MAX_VIDEO_SECONDS)} or 4 GB per video.
        {space ? ` ${videoLength(space.leftSeconds)} of video space left.` : ""}
      </p>
      {problem ? <p className="text-sm font-bold text-[var(--ui-danger)]" role="alert">{problem}</p> : null}
    </div>
  );
}
