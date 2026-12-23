import "server-only";
import { UPLOAD_PROBLEMS, videoFileProblem, type VideoRules, type VideoSpace } from "@/features/media/domain/video";
import { sanitizePlainTextInput } from "@/lib/input-safety";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { requireMediaEditor, requireMediaTarget } from "./context";
import { failVideo } from "./video-lifecycle";
import { createVideoUpload, videoConfigured } from "./video-provider";

export class VideoUploadError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(message: string, status = 422, code: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Space is an organisation's; the platform's own library has none to show. */
export async function videoWorkspace() {
  const { supabase, organizationId, canManage } = await requireMediaEditor();
  const [space, rules] = await Promise.all([
    organizationId ? supabase.rpc("organization_video_space", { p_organization_id: organizationId }) : null,
    organizationId ? supabase.rpc("organization_video_rules", { p_organization_id: organizationId }) : null,
  ]);
  if (space?.error || rules?.error) throw new Error("Video settings are unavailable.");
  return {
    configured: videoConfigured(),
    canManage,
    space: (space?.data ?? null) as VideoSpace | null,
    rules: (rules?.data ?? { requireWatching: false, authorsCanChange: true }) as VideoRules,
    isOrganization: organizationId !== null,
  };
}

/** Holds the time first, so two people can't both use the last hour. */
export async function startVideoUpload(input: Record<string, unknown>, origin: string) {
  const editor = await requireMediaEditor();
  const text = (key: string, length: number) => sanitizePlainTextInput(String(input[key] ?? ""), length).trim();
  if (input.rightsConfirmed !== true) throw new VideoUploadError("Confirm you have permission to use this video.");
  const file = { name: text("fileName", 180), type: text("fileType", 80), size: Number(input.bytes) };
  const seconds = Number(input.seconds);
  if (!file.name || !Number.isSafeInteger(file.size) || !Number.isFinite(seconds) || seconds <= 0) throw new VideoUploadError("Choose a video file.");
  const problem = videoFileProblem(file, null, null);
  if (problem) throw new VideoUploadError(problem);
  if (!videoConfigured()) throw new VideoUploadError("Video uploads aren’t set up yet.", 503);
  await requireMediaTarget(editor, { courseId: text("courseId", 120), lessonId: text("lessonId", 120) });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("service_reserve_video_upload", {
    // SQL NULL denotes platform ownership; generated RPC Args omit nullability.
    p_organization_id: editor.organizationId as string,
    p_actor_id: editor.actorId,
    p_title: text("title", 180) || file.name.replace(/\.[^.]+$/, ""),
    p_seconds: Math.ceil(seconds),
    p_bytes: file.size,
    p_rights_evidence: "Uploader confirmed permission to use this video in Project VE.",
  });
  if (error) throw new VideoUploadError(UPLOAD_PROBLEMS[error.details ?? ""] ?? "The upload couldn’t start. Try again.", 409, error.details || null);
  const video = data as { videoId: string; versionId: string; url: string };
  try {
    const upload = await createVideoUpload(video.videoId, origin);
    const { error: attachError } = await admin.rpc("service_attach_video_upload", { p_video_id: video.videoId, p_provider_upload_id: upload.uploadId });
    if (attachError) throw new Error(attachError.message);
    return { versionId: video.versionId, url: video.url, uploadUrl: upload.uploadUrl };
  } catch (cause) {
    await failVideo(video.videoId, "not_started");
    console.error("Video upload could not start", { message: cause instanceof Error ? cause.message : "unknown" });
    throw new VideoUploadError("Video uploads aren’t available right now. Try again in a few minutes.", 502);
  }
}
