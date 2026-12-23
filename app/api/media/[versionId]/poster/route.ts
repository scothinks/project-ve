import { NextResponse } from "next/server";
import { allowedVideo, PRIVATE_HEADERS } from "@/features/media/server/video-playback";
import { fetchVideoPoster } from "@/features/media/server/video-provider";
export const dynamic = "force-dynamic";
/** One still from the video, served here so no reusable link reaches the page. */
export async function GET(_request: Request, context: { params: Promise<{ versionId: string }> }) {
  try {
    const video = await allowedVideo((await context.params).versionId);
    if (video?.status !== "ready" || !video.playbackId) return new NextResponse(null, { status: 404, headers: PRIVATE_HEADERS });
    const image = await fetchVideoPoster(video.playbackId);
    const type = image.headers.get("content-type") ?? "";
    if (!image.ok || !type.startsWith("image/")) return new NextResponse(null, { status: 503, headers: PRIVATE_HEADERS });
    return new NextResponse(image.body, { headers: { ...PRIVATE_HEADERS, "Content-Type": type } });
  } catch { return new NextResponse(null, { status: 503, headers: PRIVATE_HEADERS }); }
}
