import { NextResponse } from "next/server";
import { mediaVersionId } from "@/features/media/domain/media-reference";
import type { VideoStatus } from "@/features/media/domain/video";
import { requireMediaEditor } from "@/features/media/server/context";
import { refreshVideo } from "@/features/media/server/video-lifecycle";
import { readJsonObject } from "@/lib/request-validation";
const headers = { "Cache-Control": "private, no-store" };
/**
 * POST because it can move a video forward: for this workspace's own unfinished
 * videos it also asks Mux, in case an event never reached us.
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const ids = body.ok && Array.isArray(body.data.versionIds) ? [...new Set(body.data.versionIds.map(String))] : [];
  if (!ids.length || ids.length > 50 || ids.some((id) => !mediaVersionId(`/api/media/${id}`))) return NextResponse.json({ error: "Invalid videos." }, { status: 422, headers });
  try {
    const { supabase, organizationId } = await requireMediaEditor();
    const read = async () => {
      const { data, error } = await supabase.rpc("admin_video_statuses", { p_version_ids: ids, p_organization_id: organizationId ?? undefined });
      if (error) throw new Error(error.message);
      return data as VideoStatus[];
    };
    const before = await read();
    const unfinished = before.filter((video) => video.owned && (video.status === "waiting" || (video.status === "ready" && video.captionsStatus === "pending"))).slice(0, 5);
    if (!unfinished.length) return NextResponse.json({ videos: before }, { headers });
    const arrived = new Map(await Promise.all(unfinished.map(async (video) =>
      [video.versionId, (await refreshVideo(video.versionId).catch(() => null))?.arrived] as const)));
    return NextResponse.json({ videos: (await read()).map((video) => ({ ...video, arrived: arrived.get(video.versionId) })) }, { headers });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Video status is unavailable." }, { status: 403, headers }); }
}
