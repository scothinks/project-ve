"use client";

import { useState, type ReactNode } from "react";
import { useMediaPicker } from "@/components/admin/MediaPickerProvider";
import { HostedVideo } from "@/components/media/HostedVideo";
import { MediaVideo } from "@/components/media/MediaPlayback";
import { videoCaption } from "@/features/learning/admin/lesson-page-builder-domain";
import { mediaVersionId } from "@/features/media/domain/media-reference";
import { videoFailure } from "@/features/media/domain/video";
import { CaptionsEditor } from "./CaptionsEditor";
import { useVideoState, useVideoUploads, useVideoWorkspace } from "./VideoUploadsProvider";

const linkClass = "text-xs font-extrabold text-[var(--ui-action)]";
const panelClass = "rounded-[14px] border border-[var(--ui-border-subtle)] bg-[var(--ui-surface-soft)] p-4 text-sm";

/**
 * A video block in the lesson editor. An AI suggestion is this same block with
 * nothing in it yet, so adding a video there keeps its place and its brief.
 */
export function VideoBlockEditor({ fieldClassName, lessonId, onPayloadChange, payload, placeholderDetails }: {
  fieldClassName: string;
  lessonId: string;
  onPayloadChange: (key: string, value: unknown) => void;
  payload: Record<string, unknown>;
  placeholderDetails: ReactNode;
}) {
  const { requestMedia } = useMediaPicker();
  const src = String(payload.src ?? "");
  const title = String(payload.title ?? payload.heading ?? "");
  const versionId = payload.hosted === true ? mediaVersionId(src) : null;

  async function pick() {
    const picked = await requestMedia({
      initialTab: src ? "library" : "upload",
      assetTypeFilter: ["video"],
      initialUrl: versionId ? "" : src,
      mediaKind: "video",
      placementLabel: "Video block",
      title: src ? "Change video" : "Add a video",
      uploadContext: { assetType: "video", lessonId, placement: "page_block" },
    });
    if (!picked) return;
    onPayloadChange("src", picked.url);
    onPayloadChange("hosted", picked.hosted === true);
  }
  function clear() {
    onPayloadChange("src", "");
    onPayloadChange("hosted", false);
  }
  async function pickPoster() {
    const picked = await requestMedia({
      assetTypeFilter: ["cover", "image", "infographic", "thumbnail"],
      initialUrl: String(payload.poster ?? ""),
      mediaKind: "image",
      placementLabel: "Video cover picture",
      title: "Choose a cover picture",
      uploadContext: { assetType: "image", lessonId, placement: "video_poster" },
    });
    if (picked && !picked.alreadyApplied) onPayloadChange("poster", picked.url);
  }

  return (
    <>
      <input
        aria-label="Video title"
        className={fieldClassName}
        onChange={(event) => onPayloadChange("title", event.target.value)}
        placeholder="Video title (optional)"
        value={title}
      />
      {placeholderDetails}
      {!src ? (
        <button
          className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[var(--ui-border-subtle)] bg-[var(--ui-surface-soft)] text-sm font-bold text-[var(--ui-action)] transition hover:border-[var(--ui-action)]"
          onClick={() => void pick()}
          type="button"
        >
          Add a video
          <span className="text-xs font-normal text-[var(--ui-text-muted)]">Upload one or reuse one from your library. This is optional.</span>
        </button>
      ) : versionId ? (
        <HostedVideoState
          onChange={() => void pick()}
          onClear={clear}
          onPayloadChange={onPayloadChange}
          onPickPoster={() => void pickPoster()}
          payload={payload}
          title={title}
          versionId={versionId}
        />
      ) : (
        <div className="space-y-2">
          <MediaVideo className="w-full rounded-[14px] border border-[var(--ui-border-subtle)]" controls poster={String(payload.poster ?? "") || undefined} src={src} />
          <div className="flex gap-4">
            <button className={linkClass} onClick={() => void pick()} type="button">Change video</button>
            <button className={linkClass} onClick={clear} type="button">Remove video</button>
          </div>
        </div>
      )}
      <textarea
        aria-label="Video caption"
        className="min-h-16 w-full resize-none rounded-[12px] border border-[var(--ui-control-border)] bg-[var(--ui-surface-soft)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] outline-none focus:border-[var(--ui-focus)]"
        onChange={(event) => {
          onPayloadChange("caption", event.target.value);
          // Clear the places older drafts kept it, so an emptied caption stays empty.
          for (const key of ["body", "transcript"]) if (payload[key]) onPayloadChange(key, "");
        }}
        placeholder="Line shown under the video (optional)"
        value={videoCaption(payload)}
      />
    </>
  );
}

function HostedVideoState({ onChange, onClear, onPayloadChange, onPickPoster, payload, title, versionId }: {
  onChange: () => void;
  onClear: () => void;
  onPayloadChange: (key: string, value: unknown) => void;
  onPickPoster: () => void;
  payload: Record<string, unknown>;
  title: string;
  versionId: string;
}) {
  const { upload, status } = useVideoState(versionId);
  const { cancel } = useVideoUploads();

  if (upload) return (
    <div className={panelClass}>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-bold">{upload.fileName}</p>
        <button className={linkClass} onClick={() => { onClear(); void cancel(versionId).catch(() => undefined); }} type="button">Cancel</button>
      </div>
      <progress aria-label={`Uploading ${upload.fileName}`} className="mt-3 h-2 w-full accent-[var(--ui-action)]" max={100} value={upload.percent} />
      <p className="mt-2" role="status">{upload.paused ? "Waiting for your connection. The upload will carry on by itself." : `${Math.round(upload.percent)}% uploaded`}</p>
      <p className="mt-1 text-xs text-[var(--ui-text-muted)]">Keep this tab open. You can carry on editing.</p>
    </div>
  );
  if (status === undefined) return <div className={panelClass} role="status">Checking the video…</div>;
  if (status === null) return (
    <div className={panelClass}><p className="font-bold">This video isn’t available in this workspace</p><button className={`${linkClass} mt-2`} onClick={onChange} type="button">Choose another video</button></div>
  );
  if (status.status === "waiting") return (
    <div className={panelClass}>
      <p className="font-bold" role="status">{status.arrived === false ? "Waiting for the upload" : "Getting your video ready"}</p>
      <p className="mt-1">{status.arrived === false
        ? "It’s uploading in another tab or by someone else. If that has stopped, choose the file again."
        : "This usually takes a few minutes. You can leave this page. Drafts save as normal, and publishing waits until it’s done."}</p>
      <button className={`${linkClass} mt-2`} onClick={onChange} type="button">Choose another video</button>
    </div>
  );
  if (status.status === "failed") {
    const failure = videoFailure(status.failureReason);
    return (
      <div className="rounded-[14px] border border-[var(--ui-danger)] p-4 text-sm" role="alert">
        <p className="font-bold">{failure.title}</p>
        <p className="mt-1">{failure.next} The lesson can’t be published until this is replaced or removed.</p>
        <div className="mt-2 flex gap-4">
          <button className={linkClass} onClick={onChange} type="button">Choose another file</button>
          <button className={linkClass} onClick={onClear} type="button">Remove video</button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <HostedVideo key={versionId} poster={String(payload.poster ?? "") || undefined} seconds={status.seconds} title={title} versionId={versionId} />
      <div className="flex flex-wrap gap-4">
        <button className={linkClass} onClick={onChange} type="button">Change video</button>
        <button className={linkClass} onClick={onClear} type="button">Remove video</button>
        <button className={linkClass} onClick={onPickPoster} type="button">{payload.poster ? "Change cover picture" : "Choose a cover picture"}</button>
        {payload.poster ? <button className={linkClass} onClick={() => onPayloadChange("poster", "")} type="button">Use a frame from the video</button> : null}
      </div>
      <CaptionsEditor status={status} title={title} />
      <WatchingRule hasCaptions={status.captionsStatus === "draft" || status.captionsStatus === "checked"} onPayloadChange={onPayloadChange} payload={payload} versionId={versionId} />
    </div>
  );
}

function WatchingRule({ hasCaptions, onPayloadChange, payload, versionId }: {
  hasCaptions: boolean;
  onPayloadChange: (key: string, value: unknown) => void;
  payload: Record<string, unknown>;
  versionId: string;
}) {
  const { workspace } = useVideoWorkspace();
  const [name] = useState(() => `watching-${versionId}-${Math.random().toString(36).slice(2)}`);
  if (!workspace) return null;
  const { requireWatching, authorsCanChange } = workspace.rules;
  const chosen = payload.watching === "required" || payload.watching === "optional" ? payload.watching === "required" : requireWatching;
  const required = authorsCanChange ? chosen : requireWatching;
  return (
    <fieldset className={panelClass}>
      <legend className="px-1 font-bold">Does the learner need to watch it?</legend>
      {authorsCanChange ? (
        <div className="space-y-2">
          <label className="flex gap-2"><input checked={!required} name={name} onChange={() => onPayloadChange("watching", "optional")} type="radio" /><span>No, it supports the lesson</span></label>
          <label className="flex gap-2"><input checked={required} name={name} onChange={() => onPayloadChange("watching", "required")} type="radio" /><span>Yes, the video is the lesson. They continue once they’ve watched 90%.</span></label>
        </div>
      ) : <p>{required ? "Yes. Your organisation asks learners to watch videos before they continue." : "No. Your organisation lets learners continue at any time."}</p>}
      {required ? (
        <>
          <label className="mt-3 flex gap-2">
            <input checked={payload.transcriptCounts !== false} onChange={(event) => onPayloadChange("transcriptCounts", event.target.checked)} type="checkbox" />
            <span>Let learners read the transcript instead</span>
          </label>
          {!hasCaptions && payload.transcriptCounts !== false ? <p className="mt-1 text-xs">There’s no transcript yet, so learners will need to watch it for now.</p> : null}
        </>
      ) : null}
    </fieldset>
  );
}
