"use client";

import type { UpChunk } from "@mux/upchunk";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { VideoRules, VideoSpace, VideoStatus } from "@/features/media/domain/video";

// Uploads live here, above the pickers and pages that start them, so closing a
// panel or moving around the admin area never interrupts one.

export type VideoUpload = { fileName: string; bytes: number; percent: number; paused: boolean };
export type VideoWorkspace = { configured: boolean; canManage: boolean; isOrganization: boolean; space: VideoSpace | null; rules: VideoRules };
export type VideoUploadTarget = { courseId?: string | null; lessonId?: string | null };

type VideoUploadsValue = {
  uploads: Record<string, VideoUpload>;
  statuses: Record<string, VideoStatus | null>;
  follow: (versionId: string) => () => void;
  refresh: (versionIds: string[]) => Promise<void>;
  start: (file: File, seconds: number, target: VideoUploadTarget) => Promise<{ url: string; assetVersionId: string }>;
  cancel: (versionId: string) => Promise<void>;
  workspace: VideoWorkspace | null;
  loadWorkspace: () => Promise<VideoWorkspace>;
};

const VideoUploadsContext = createContext<VideoUploadsValue | null>(null);
const CHECK_EVERY_MS = 5_000;

async function send(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Something went wrong. Try again.");
  return result;
}

function settled(status: VideoStatus | null | undefined) {
  return status === null || status?.status === "failed" || (status?.status === "ready" && status.captionsStatus !== "pending");
}

export function VideoUploadsProvider({ children }: { children: ReactNode }) {
  const [uploads, setUploads] = useState<Record<string, VideoUpload>>({});
  const [statuses, setStatuses] = useState<Record<string, VideoStatus | null>>({});
  const [followed, setFollowed] = useState<Record<string, number>>({});
  const [workspace, setWorkspace] = useState<VideoWorkspace | null>(null);
  const transfers = useRef(new Map<string, UpChunk>());

  const refresh = useCallback(async (versionIds: string[]) => {
    if (!versionIds.length) return;
    const { videos } = await send("/api/admin/media/videos/status", { versionIds: versionIds.slice(0, 50) }) as { videos: VideoStatus[] };
    // Null means this workspace can't see it: stop asking.
    setStatuses((current) => ({ ...current, ...Object.fromEntries(versionIds.map((id) => [id, videos.find((video) => video.versionId === id) ?? null])) }));
  }, []);

  const follow = useCallback((versionId: string) => {
    const change = (by: number) => setFollowed((current) => ({ ...current, [versionId]: Math.max(0, (current[versionId] ?? 0) + by) }));
    change(1);
    return () => change(-1);
  }, []);

  const open = Object.keys(followed).filter((id) => followed[id] > 0 && !uploads[id] && !settled(statuses[id])).sort().join(",");
  useEffect(() => {
    if (!open) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      if (document.visibilityState === "visible") await refresh(open.split(",")).catch(() => undefined);
      if (!stopped) timer = setTimeout(check, CHECK_EVERY_MS);
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [open, refresh]);

  const uploading = Object.keys(uploads).length > 0;
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);
  useEffect(() => {
    const active = transfers.current;
    return () => { for (const transfer of active.values()) transfer.abort(); active.clear(); };
  }, []);

  const loadWorkspace = useCallback(async () => {
    const response = await fetch("/api/admin/media/videos", { cache: "no-store" });
    const body = await response.json().catch(() => ({})) as VideoWorkspace & { error?: string };
    if (!response.ok) throw new Error(body.error || "Video settings are unavailable.");
    setWorkspace(body);
    return body;
  }, []);

  const finishTransfer = useCallback((versionId: string) => {
    transfers.current.delete(versionId);
    setUploads((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== versionId)));
  }, []);

  const cancel = useCallback(async (versionId: string) => {
    transfers.current.get(versionId)?.abort();
    finishTransfer(versionId);
    await send("/api/admin/media/videos/cancel", { versionId });
    await refresh([versionId]).catch(() => undefined);
  }, [finishTransfer, refresh]);

  const start = useCallback(async (file: File, seconds: number, target: VideoUploadTarget) => {
    const { UpChunk } = await import("@mux/upchunk");
    const video = await send("/api/admin/media/videos", {
      fileName: file.name, fileType: file.type, bytes: file.size, seconds, rightsConfirmed: true, courseId: target.courseId ?? "", lessonId: target.lessonId ?? "",
    }) as { versionId: string; url: string; uploadUrl: string };
    const { versionId } = video;
    const change = (fields: Partial<VideoUpload>) => setUploads((current) => current[versionId] ? { ...current, [versionId]: { ...current[versionId], ...fields } } : current);
    setUploads((current) => ({ ...current, [versionId]: { fileName: file.name, bytes: file.size, percent: 0, paused: false } }));
    // Sent in pieces: a dropped connection repeats one piece, not the whole file.
    const transfer = UpChunk.createUpload({ endpoint: video.uploadUrl, file, dynamicChunkSize: true, useLargeFileWorkaround: true });
    transfers.current.set(versionId, transfer);
    transfer.on("progress", (event) => change({ percent: Math.min(100, event.detail) }));
    transfer.on("offline", () => change({ paused: true }));
    transfer.on("online", () => change({ paused: false }));
    transfer.on("success", () => finishTransfer(versionId));
    transfer.on("error", () => void cancel(versionId).catch(() => undefined));
    return { url: video.url, assetVersionId: versionId };
  }, [cancel, finishTransfer]);

  const value = useMemo(() => ({ uploads, statuses, follow, refresh, start, cancel, workspace, loadWorkspace }),
    [cancel, follow, loadWorkspace, refresh, start, statuses, uploads, workspace]);
  return <VideoUploadsContext.Provider value={value}>{children}</VideoUploadsContext.Provider>;
}

export function useVideoUploads() {
  const value = useContext(VideoUploadsContext);
  if (!value) throw new Error("useVideoUploads must be used within a VideoUploadsProvider.");
  return value;
}

/** Follows one video until it is ready, wherever its upload was started. */
export function useVideoState(versionId: string | null) {
  const { uploads, statuses, follow } = useVideoUploads();
  useEffect(() => versionId ? follow(versionId) : undefined, [follow, versionId]);
  return { upload: versionId ? uploads[versionId] : undefined, status: versionId ? statuses[versionId] : undefined };
}

/** Space and watching rules for this workspace, loaded once when first needed. */
export function useVideoWorkspace(wanted = true) {
  const { workspace, loadWorkspace } = useVideoUploads();
  const [error, setError] = useState("");
  useEffect(() => {
    if (wanted && !workspace) loadWorkspace().catch((reason: Error) => setError(reason.message));
  }, [loadWorkspace, wanted, workspace]);
  return { workspace, error, reload: loadWorkspace };
}
