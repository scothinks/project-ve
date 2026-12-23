import { NextResponse } from "next/server";
import { failVideo, settleVideoAsset } from "@/features/media/server/video-lifecycle";
import { readVideoAsset, readVideoWebhook, VideoUnavailableError } from "@/features/media/server/video-provider";
export const dynamic = "force-dynamic";
/**
 * Mux reports progress here. Nothing is trusted until the signature over the
 * exact body is checked, old signatures are refused, and every step can repeat.
 */
export async function POST(request: Request) {
  const body = await request.text();
  let event: Awaited<ReturnType<typeof readVideoWebhook>>;
  try { event = await readVideoWebhook(body, request.headers); }
  catch (error) { return new NextResponse(null, { status: error instanceof VideoUnavailableError ? 503 : 401 }); }
  try {
    switch (event.type) {
      case "video.asset.ready":
      case "video.asset.errored":
        await settleVideoAsset(event.data);
        break;
      case "video.asset.track.ready":
      case "video.asset.track.errored":
        if (event.data.type === "text" && event.data.asset_id) await settleVideoAsset(await readVideoAsset(event.data.asset_id));
        break;
      case "video.upload.cancelled":
      case "video.upload.errored": {
        const videoId = event.data.new_asset_settings?.passthrough;
        if (videoId) await failVideo(videoId, event.type === "video.upload.errored" ? "interrupted" : "cancelled");
        break;
      }
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    // Mux tries again after an error, which is what we want.
    console.error("Video event failed", { type: event.type, message: error instanceof Error ? error.message : "unknown" });
    return new NextResponse(null, { status: 500 });
  }
}
