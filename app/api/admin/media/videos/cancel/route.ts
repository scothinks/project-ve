import { NextResponse } from "next/server";
import { mediaVersionId } from "@/features/media/domain/media-reference";
import type { VideoStatus } from "@/features/media/domain/video";
import { requireMediaEditor } from "@/features/media/server/context";
import { cancelVideo } from "@/features/media/server/video-lifecycle";
import { readJsonObject } from "@/lib/request-validation";
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const versionId = body.ok ? String(body.data.versionId ?? "") : "";
  if (!mediaVersionId(`/api/media/${versionId}`)) return NextResponse.json({ error: "Invalid video." }, { status: 422 });
  try {
    const { supabase, organizationId } = await requireMediaEditor();
    const { data, error } = await supabase.rpc("admin_video_statuses", { p_version_ids: [versionId], p_organization_id: organizationId ?? undefined });
    if (error || !(data as VideoStatus[])[0]?.owned) throw new Error("This upload belongs to another workspace.");
    await cancelVideo(versionId);
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "The upload couldn’t be cancelled." }, { status: 403 }); }
}
