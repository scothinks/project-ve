import "server-only";
import type Mux from "@mux/mux-node";
import { normalizeCaptions } from "@/features/media/domain/captions";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { cancelVideoUpload, deleteVideoAsset, generatedCaptionTrack, readVideoAsset, readVideoUpload, takeGeneratedCaptions } from "./video-provider";

/** The parts of a video file that both events and direct reads describe. */
type VideoAsset = Pick<Mux.Video.Asset, "id" | "status" | "upload_id" | "passthrough" | "duration" | "playback_ids" | "tracks">;

// Moves a video from uploaded to ready. Signed events call this, and so does the
// editor's status check, so a missed event never leaves a video stuck. Every
// step is safe to repeat.

type HostedVideo = {
  videoId: string;
  versionId: string | null;
  status: "waiting" | "ready" | "failed";
  seconds: number;
  uploadId: string | null;
  assetId: string | null;
  playbackId: string | null;
  captionsStatus: "pending" | "none" | "draft" | "checked";
  readyAt: string | null;
  expiresAt: string;
};

const CAPTIONS_GIVE_UP_MS = 60 * 60 * 1000;

export async function hostedVideo(lookup: { versionId: string } | { assetId: string }) {
  const { data, error } = await createSupabaseAdminClient().rpc("service_hosted_video",
    "versionId" in lookup ? { p_version_id: lookup.versionId } : { p_provider_asset_id: lookup.assetId });
  if (error) throw new Error(error.message);
  return data as HostedVideo | null;
}

export async function failVideo(videoId: string, reason: string) {
  const { error } = await createSupabaseAdminClient().rpc("service_fail_video_upload", { p_video_id: videoId, p_reason: reason });
  if (error) throw new Error(error.message);
}

async function draftCaptions(videoId: string, vtt: string) {
  const { error } = await createSupabaseAdminClient().rpc("service_draft_video_captions", { p_video_id: videoId, p_vtt: vtt });
  if (error) throw new Error(error.message);
}

export async function settleVideoAsset(asset: VideoAsset) {
  const videoId = asset.passthrough;
  if (!videoId || !asset.upload_id) return;
  if (asset.status === "errored") {
    await failVideo(videoId, "unreadable");
    await deleteVideoAsset(asset.id);
    return;
  }
  if (asset.status !== "ready") return;
  const playbackId = asset.playback_ids?.find((item) => item.policy === "signed")?.id;
  // A sound-only file has no picture to play.
  const hasPicture = asset.tracks?.some((track) => track.type === "video") ?? false;
  if (!playbackId || !asset.duration || !hasPicture) {
    await failVideo(videoId, "unreadable");
    await deleteVideoAsset(asset.id);
    return;
  }
  const { data, error } = await createSupabaseAdminClient().rpc("service_finish_video_upload", {
    p_provider_upload_id: asset.upload_id, p_provider_asset_id: asset.id, p_provider_playback_id: playbackId, p_duration_seconds: asset.duration,
  });
  // Another environment can share this Mux account; its videos aren't ours.
  if (error?.code === "P0002") return;
  if (error) throw new Error(error.message);
  if ((data as { deleteRemote?: boolean }).deleteRemote) {
    await deleteVideoAsset(asset.id);
    return;
  }
  await settleCaptions(asset, playbackId);
}

async function settleCaptions(asset: VideoAsset, playbackId: string) {
  const video = await hostedVideo({ assetId: asset.id });
  if (video?.captionsStatus !== "pending") return;
  const track = generatedCaptionTrack(asset);
  if (track?.status === "ready" && track.id) {
    const captions = await takeGeneratedCaptions(asset.id, playbackId, track.id);
    await draftCaptions(video.videoId, normalizeCaptions(captions.vtt) ?? "");
    await captions.removeOriginal();
    return;
  }
  const waitedTooLong = video.readyAt !== null && Date.now() - Date.parse(video.readyAt) > CAPTIONS_GIVE_UP_MS;
  if (track?.status === "errored" || waitedTooLong) await draftCaptions(video.videoId, "");
}

/** Asks Mux about one unfinished video. Returns true once the file has arrived. */
export async function refreshVideo(versionId: string): Promise<{ arrived: boolean }> {
  const video = await hostedVideo({ versionId });
  if (!video?.uploadId) return { arrived: false };
  if (video.status === "ready" && video.captionsStatus === "pending" && video.assetId) {
    await settleVideoAsset(await readVideoAsset(video.assetId));
    return { arrived: true };
  }
  if (video.status !== "waiting") return { arrived: true };
  const upload = await readVideoUpload(video.uploadId);
  if (upload.asset_id) {
    await settleVideoAsset(await readVideoAsset(upload.asset_id));
    return { arrived: true };
  }
  if (upload.status !== "waiting") await failVideo(video.videoId, upload.status === "cancelled" ? "cancelled" : "interrupted");
  return { arrived: false };
}

/** Stops an upload and gives its time back. The browser may still be sending. */
export async function cancelVideo(versionId: string) {
  const video = await hostedVideo({ versionId });
  if (video?.status !== "waiting") return;
  await failVideo(video.videoId, "cancelled");
  // If the file already arrived, its own event finds the failed record and deletes it.
  if (video.uploadId) await cancelVideoUpload(video.uploadId).catch(() => undefined);
}

/** Removes the provider's file before the library forgets the video. */
export async function removeHostedVideo(versionId: string) {
  const video = await hostedVideo({ versionId });
  if (video?.assetId) await deleteVideoAsset(video.assetId);
  else await cancelVideo(versionId);
}
