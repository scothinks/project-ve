"use client";

import { useState } from "react";
import { AdminDrawer } from "@/components/admin/AdminDialog";
import { formatCaptions, parseCaptions, type CaptionCue } from "@/features/media/domain/captions";
import { mediaUrl } from "@/features/media/domain/media-reference";
import { videoClock, type VideoStatus } from "@/features/media/domain/video";
import { useVideoUploads } from "./VideoUploadsProvider";

const buttonClass = "rounded-full border border-[var(--ui-border-subtle)] px-4 py-2 text-sm font-bold disabled:opacity-50";

const summary: Record<VideoStatus["captionsStatus"], string> = {
  pending: "Captions are being drafted. This can take a few minutes more.",
  none: "No captions. Some learners won’t be able to follow this video.",
  draft: "Captions were drafted automatically and haven’t been checked. Learners can see them.",
  checked: "Captions checked.",
};

/** Captions belong to the video, so a correction reaches every lesson using it. */
export function CaptionsEditor({ status, title }: { status: VideoStatus; title: string }) {
  const { refresh } = useVideoUploads();
  const [open, setOpen] = useState(false);
  const [cues, setCues] = useState<CaptionCue[] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const exists = status.captionsStatus === "draft" || status.captionsStatus === "checked";

  async function load() {
    setOpen(true); setMessage(""); setCues(exists ? null : []);
    if (!exists) return;
    try {
      const response = await fetch(`${mediaUrl(status.versionId)}/captions`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setCues(parseCaptions(await response.text()));
    } catch { setMessage("Captions couldn’t load. Close this and try again."); }
  }
  async function readFile(file: File | undefined) {
    if (!file) return;
    const next = file.size <= 1_000_000 ? parseCaptions(await file.text()) : [];
    if (next.length) { setCues(next); setMessage(""); } else setMessage("These captions couldn’t be read. Use a WebVTT or SRT file.");
  }
  async function save() {
    if (!cues) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/media/videos/captions", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ versionId: status.versionId, captions: formatCaptions(cues) }),
      });
      if (!response.ok) throw new Error(((await response.json()) as { error?: string }).error);
      await refresh([status.versionId]).catch(() => undefined);
      setOpen(false);
    } catch (error) { setMessage(error instanceof Error && error.message ? error.message : "Captions couldn’t be saved."); }
    finally { setBusy(false); }
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-[14px] border p-4 text-sm ${status.captionsStatus === "none" || status.captionsStatus === "draft" ? "border-[var(--ui-warning)]" : "border-[var(--ui-border-subtle)]"}`}>
      <p className="min-w-0 flex-1">{summary[status.captionsStatus]}</p>
      {status.owned && status.captionsStatus !== "pending" ? (
        <button className={buttonClass} onClick={() => void load()} type="button">{status.captionsStatus === "none" ? "Add captions" : status.captionsStatus === "draft" ? "Check captions" : "Edit captions"}</button>
      ) : null}
      <AdminDrawer description={title || undefined} onOpenChange={setOpen} open={open} title={exists ? "Check captions" : "Add captions"} widthClassName="w-full max-w-[560px]">
        <div className="space-y-4 text-sm">
          <p>Fix anything that was misheard. These are also the transcript, and changes reach every lesson that uses this video.</p>
          {cues === null && !message ? <p role="status">Loading captions…</p> : null}
          {cues?.map((cue, index) => (
            <label className="grid grid-cols-[4rem_1fr] gap-3" key={index}>
              <span className="pt-2 tabular-nums text-[var(--ui-text-muted)]">{videoClock(cue.start)}</span>
              <textarea
                aria-label={`Caption at ${videoClock(cue.start)}`}
                className="min-h-14 rounded-[12px] border border-[var(--ui-control-border)] bg-[var(--ui-surface)] px-3 py-2"
                onChange={(event) => setCues(cues.map((item, at) => at === index ? { ...item, text: event.target.value } : item))}
                value={cue.text}
              />
            </label>
          ))}
          <label className={`${buttonClass} inline-block cursor-pointer focus-within:border-[var(--ui-focus)]`}>
            {cues?.length ? "Replace with a caption file" : "Choose a caption file"}
            <input accept=".vtt,.srt,text/vtt" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void readFile(file); }} type="file" />
          </label>
          <p className="text-xs text-[var(--ui-text-muted)]">WebVTT or SRT.</p>
          {message ? <p className="font-bold text-[var(--ui-danger)]" role="alert">{message}</p> : null}
          <button className="w-full rounded-full bg-[var(--ui-action)] px-5 py-3 font-extrabold text-[var(--ui-on-action)] disabled:opacity-50" disabled={busy || !cues?.some((cue) => cue.text.trim())} onClick={() => void save()} type="button">
            {busy ? "Saving…" : "Save as checked"}
          </button>
        </div>
      </AdminDrawer>
    </div>
  );
}
