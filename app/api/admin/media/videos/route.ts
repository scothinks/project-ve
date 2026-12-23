import { NextResponse } from "next/server";
import { startVideoUpload, VideoUploadError, videoWorkspace } from "@/features/media/server/video-upload";
import { readJsonObject } from "@/lib/request-validation";
const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  try { return NextResponse.json(await videoWorkspace(), { headers }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Video settings are unavailable." }, { status: 403, headers }); }
}
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const origin = request.headers.get("origin");
  if (!body.ok || !origin) return NextResponse.json({ error: "Choose a video file." }, { status: 422, headers });
  try { return NextResponse.json(await startVideoUpload(body.data, origin), { headers }); }
  catch (error) {
    if (error instanceof VideoUploadError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status, headers });
    return NextResponse.json({ error: error instanceof Error ? error.message : "The upload couldn’t start." }, { status: 403, headers });
  }
}
