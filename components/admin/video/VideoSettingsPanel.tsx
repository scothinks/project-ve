"use client";

import { useState } from "react";
import { videoLength, type VideoRules } from "@/features/media/domain/video";
import { useVideoWorkspace } from "./VideoUploadsProvider";

/** Video space, and the organisation's default for required watching. */
export function VideoSettingsPanel() {
  const { workspace, reload } = useVideoWorkspace();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!workspace?.isOrganization || !workspace.space) return null;
  const { canManage, rules, space } = workspace;

  async function save(next: VideoRules) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/media/videos/rules", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      if (!response.ok) throw new Error(((await response.json()) as { error?: string }).error);
      await reload();
      setMessage("Saved. This applies to published lessons now.");
    } catch (error) { setMessage(error instanceof Error && error.message ? error.message : "The rule couldn’t be saved."); }
    finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="video-settings" className="space-y-4 rounded-xl border p-5 text-sm">
      <h2 className="text-lg font-bold" id="video-settings">Video</h2>
      <p>{space.totalSeconds > 0
        ? `${videoLength(space.leftSeconds)} of video space left. You’ve used ${videoLength(space.usedSeconds)} of ${videoLength(space.totalSeconds)}.`
        : "You don’t have any video space yet."}</p>
      <fieldset className="space-y-2" disabled={busy || !canManage}>
        <legend className="font-bold">When an author adds a video, learners</legend>
        <label className="flex gap-2"><input checked={!rules.requireWatching} name="organisation-watching" onChange={() => void save({ ...rules, requireWatching: false })} type="radio" /><span>Can continue any time. Best when videos support the lesson.</span></label>
        <label className="flex gap-2"><input checked={rules.requireWatching} name="organisation-watching" onChange={() => void save({ ...rules, requireWatching: true })} type="radio" /><span>Must watch it to continue. Best for compliance and induction.</span></label>
        <label className="flex gap-2 pt-1"><input checked={rules.authorsCanChange} onChange={(event) => void save({ ...rules, authorsCanChange: event.target.checked })} type="checkbox" /><span>Authors can change this for each video</span></label>
      </fieldset>
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
