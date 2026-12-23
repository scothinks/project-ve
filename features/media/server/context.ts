import "server-only";
import { getSelectedAdminWorkspaceId, requireAdmin } from "@/features/admin/application/context";
import { PLATFORM_CATALOG_WORKSPACE_ID } from "@/features/admin/shared/workspace";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function mediaRequestContext() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const workspace = await getSelectedAdminWorkspaceId();
  const organizationId = workspace === "platform" || workspace === PLATFORM_CATALOG_WORKSPACE_ID ? null : workspace;
  if (organizationId && !/^[a-f0-9-]{36}$/.test(organizationId)) throw new Error("Select a valid workspace.");
  return { supabase, organizationId };
}
export async function requireMediaEditor() {
  const { profile, supabase, workspace } = await requireAdmin();
  const organizationId = workspace.id === "platform" || workspace.id === PLATFORM_CATALOG_WORKSPACE_ID ? null : workspace.id;
  const context = { supabase, organizationId };
  const { data, error } = await context.supabase.rpc("media_workspace_permissions", { p_organization_id: context.organizationId ?? undefined });
  const permissions = data as { canEdit?: boolean; canManage?: boolean } | null;
  if (error || !permissions?.canEdit) throw new Error("Media editor access is required in the selected workspace.");
  return { ...context, actorId: profile.id, canManage: permissions.canManage === true };
}
/** A saved target must belong to the selected workspace. New-course uploads need no target. */
export async function requireMediaTarget(
  { supabase, organizationId }: Pick<Awaited<ReturnType<typeof requireMediaEditor>>, "supabase" | "organizationId">,
  target: { courseId: string; lessonId: string },
) {
  let courseId = target.courseId;
  if (target.lessonId) {
    const { data, error } = await supabase.from("lessons").select("course_id").eq("id", target.lessonId).single();
    if (error || !data || (courseId && courseId !== data.course_id)) throw new Error("Invalid lesson media context.");
    courseId = data.course_id;
  }
  if (courseId) {
    const { data, error } = await supabase.from("courses").select("organization_id").eq("id", courseId).single();
    if (error || !data || data.organization_id !== organizationId) throw new Error("Select the course's workspace before uploading media.");
  }
}
