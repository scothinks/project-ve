import { NextResponse } from "next/server";
import { requireMediaEditor } from "@/features/media/server/context";
import { readJsonObject } from "@/lib/request-validation";
export async function PUT(request: Request) {
  const body = await readJsonObject(request);
  if (!body.ok || typeof body.data.requireWatching !== "boolean" || typeof body.data.authorsCanChange !== "boolean") return NextResponse.json({ error: "Choose a watching rule." }, { status: 422 });
  try {
    const { supabase, organizationId } = await requireMediaEditor();
    if (!organizationId) throw new Error("Choose an organisation workspace.");
    const { data, error } = await supabase.rpc("admin_update_organization_video_rules", {
      p_organization_id: organizationId, p_require_watching: body.data.requireWatching, p_authors_can_change: body.data.authorsCanChange });
    if (error) throw new Error(error.message);
    return NextResponse.json({ rules: data });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "The rule couldn’t be saved." }, { status: 403 }); }
}
