import { NextResponse } from "next/server";
import { mediaVersionId } from "@/features/media/domain/media-reference";
import { mediaRequestContext } from "@/features/media/server/context";
import { PRIVATE_HEADERS } from "@/features/media/server/video-playback";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await context.params;
  if (!mediaVersionId(`/api/media/${versionId}`)) return new NextResponse(null, { status: 404, headers: PRIVATE_HEADERS });
  try {
    const { supabase, organizationId } = await mediaRequestContext();
    const { data, error } = await supabase.rpc("media_video_captions", { p_version_id: versionId, p_organization_id: organizationId ?? undefined });
    if (error || !data) return new NextResponse(null, { status: 404, headers: PRIVATE_HEADERS });
    return new NextResponse(data, { headers: { ...PRIVATE_HEADERS, "Content-Type": "text/vtt; charset=utf-8" } });
  } catch { return new NextResponse(null, { status: 503, headers: PRIVATE_HEADERS }); }
}
