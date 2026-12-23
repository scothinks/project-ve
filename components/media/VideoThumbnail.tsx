"use client";
import { useState } from "react";
import { videoClock } from "@/features/media/domain/video";
import { mediaUrl } from "@/features/media/domain/media-reference";

/** A still from an uploaded video. A missing one leaves a plain dark frame. */
export function VideoThumbnail({ versionId, seconds, src }: { versionId: string; seconds?: number; src?: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="absolute inset-0 block bg-black">
      {/* Private and already sized; Next's shared image cache must not see it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {missing ? null : <img alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setMissing(true)} src={src || `${mediaUrl(versionId)}/poster`} />}
      {seconds ? <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-bold text-white">{videoClock(seconds)}</span> : null}
    </span>
  );
}
