import { NextResponse } from "next/server";
import { normalizeCaptions } from "@/features/media/domain/captions";
import { requireMediaEditor } from "@/features/media/server/context";
import { readJsonObject } from "@/lib/request-validation";
export async function PUT(request: Request) {
  const body = await readJsonObject(request);
  const captions = body.ok && typeof body.data.captions === "string" && body.data.captions.length <= 1_000_000 ? normalizeCaptions(body.data.captions) : null;
  if (!body.ok || !captions) return NextResponse.json({ error: "These captions couldn’t be read. Use a WebVTT or SRT file." }, { status: 422 });
  try {
    const { supabase, organizationId } = await requireMediaEditor();
    const { error } = await supabase.rpc("admin_save_video_captions", { p_version_id: String(body.data.versionId ?? ""), p_vtt: captions, p_organization_id: organizationId ?? undefined });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Captions couldn’t be saved." }, { status: 403 }); }
}
