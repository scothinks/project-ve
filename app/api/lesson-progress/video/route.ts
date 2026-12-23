import { NextResponse } from "next/server";
import { mediaVersionId } from "@/features/media/domain/media-reference";
import { getNumberField, getStringField, readJsonObject, validationErrorResponse, type ValidationIssue } from "@/lib/request-validation";
import { createSupabaseServerClient } from "@/lib/supabase-server";
/** A learner's own watching. The database checks access and adds up the time. */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body.ok) return validationErrorResponse(body.issues);
  const issues: ValidationIssue[] = [];
  const lessonId = getStringField(body.data, "lessonId", issues);
  const pageId = getStringField(body.data, "pageId", issues);
  const versionId = getStringField(body.data, "versionId", issues);
  const method = getStringField(body.data, "method", issues, { required: false });
  if (issues.length || !lessonId || !pageId || !versionId || !mediaVersionId(`/api/media/${versionId}`)) return validationErrorResponse(issues);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Progress is unavailable." }, { status: 503 });
  const target = { p_lesson_id: lessonId, p_page_id: pageId, p_version_id: versionId };
  let result;
  if (method) {
    result = await supabase.rpc("finish_video_without_watching", { ...target, p_method: method });
  } else {
    const from = getNumberField(body.data, "from", issues, { integer: true, min: 0 });
    const to = getNumberField(body.data, "to", issues, { integer: true, min: 1 });
    if (issues.length || from === null || to === null) return validationErrorResponse(issues);
    result = await supabase.rpc("record_video_watching", { ...target, p_from: from, p_to: to });
  }
  if (result.error) {
    const status = { "42501": 401, P0002: 404, "22023": 422, "23514": 409 }[result.error.code] ?? 503;
    return NextResponse.json({ error: result.error.message }, { status });
  }
  return NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
}
