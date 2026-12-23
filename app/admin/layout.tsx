import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { MediaPickerProvider } from "@/components/admin/MediaPickerProvider";
import { VideoUploadsProvider } from "@/components/admin/video/VideoUploadsProvider";
import { getAdminOrganizationContexts, requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { profile, supabase, workspace } = await requireAdmin();
  const organizationContexts = await getAdminOrganizationContexts(supabase, profile.id, profile);

  return (
    <VideoUploadsProvider key={workspace.id}>
    <MediaPickerProvider>
      <AdminShell
        currentWorkspace={workspace}
        organizationContexts={organizationContexts}
        profile={profile}
      >
        {children}
      </AdminShell>
    </MediaPickerProvider>
    </VideoUploadsProvider>
  );
}
