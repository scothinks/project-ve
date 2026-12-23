import "server-only";
import { HOSTED_VIDEO_BUCKET, mediaVersionId } from "@/features/media/domain/media-reference";
import { mediaRequestContext } from "./context";
import { hostedVideo } from "./video-lifecycle";

export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", Vary: "Cookie" };

/** The database decides first, with the caller's own session. Null means no. */
export async function allowedVideo(versionId: string) {
  if (!mediaVersionId(`/api/media/${versionId}`)) return null;
  const { supabase, organizationId } = await mediaRequestContext();
  const { data, error } = await supabase.rpc("media_delivery", { p_version_id: versionId, p_organization_id: organizationId ?? undefined });
  if (error) throw new Error(error.message);
  if ((data as { bucket?: string } | null)?.bucket !== HOSTED_VIDEO_BUCKET) return null;
  return hostedVideo({ versionId });
}
