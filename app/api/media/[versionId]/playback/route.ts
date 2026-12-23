import { NextResponse } from "next/server";
import { allowedVideo, PRIVATE_HEADERS } from "@/features/media/server/video-playback";
import { signedStreamUrl } from "@/features/media/server/video-provider";
export const dynamic = "force-dynamic";
/** A short-lived link to play one video, given only after the access check. */
export async function GET(_request: Request, context: { params: Promise<{ versionId: string }> }) {
  try {
    const video = await allowedVideo((await context.params).versionId);
    if (!video) return NextResponse.json({ error: "Video unavailable." }, { status: 404, headers: PRIVATE_HEADERS });
    if (video.status !== "ready" || !video.playbackId) return NextResponse.json({ status: video.status }, { status: 409, headers: PRIVATE_HEADERS });
    return NextResponse.json({
      status: "ready",
      src: await signedStreamUrl(video.playbackId, video.seconds),
      hasCaptions: video.captionsStatus === "draft" || video.captionsStatus === "checked",
    }, { headers: PRIVATE_HEADERS });
  } catch { return NextResponse.json({ error: "Video unavailable." }, { status: 503, headers: PRIVATE_HEADERS }); }
}
