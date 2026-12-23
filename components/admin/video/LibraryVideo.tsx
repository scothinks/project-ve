"use client";

import { VideoThumbnail } from "@/components/media/VideoThumbnail";
import type { LibraryAsset } from "@/features/media/domain/media-reference";
import { videoFailure } from "@/features/media/domain/video";
import { useVideoState } from "./VideoUploadsProvider";

/** A video in the library, including ones still on their way. */
export function LibraryVideo({ asset }: { asset: LibraryAsset }) {
  const unfinished = asset.video_status !== "ready";
  const { upload, status } = useVideoState(unfinished ? asset.id : null);
  const state = status?.status ?? asset.video_status;
  if (state === "ready") return <VideoThumbnail seconds={status?.seconds ?? asset.seconds ?? 0} versionId={asset.id} />;
  return (
    <span className="grid h-full place-items-center p-4 text-center text-sm" role="status">
      {state === "failed" ? videoFailure(status?.failureReason ?? null).title : upload ? `Uploading, ${Math.round(upload.percent)}%` : "Getting ready"}
    </span>
  );
}
