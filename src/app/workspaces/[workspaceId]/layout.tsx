import type { ReactNode } from "react";
import { headers } from "next/headers";
import { WorkspaceShell } from "@/components/identity/workspace-shell";
import { library } from "@/server/documents/documents";
import { verifiedActor } from "@/server/identity/auth";
import { getWorkspace, workspaceChoices } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";
import "./workspace.css";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const request = await headers();
  const [workspace, { workspaces }, actor, permissions] = await workspacePage(
    Promise.all([
      getWorkspace(request, workspaceId),
      workspaceChoices(request),
      verifiedActor(request),
      library(request, workspaceId, "", undefined),
    ]),
  );
  return (
    <WorkspaceShell
      key={workspace.id + "/" + workspace.actorId}
      workspace={{
        id: workspace.id,
        name: workspace.name,
        role: workspace.role,
      }}
      choices={workspaces.map(({ id, name }) => ({ id, name }))}
      account={actor?.name || "Account"}
      documents={permissions.canCreate || permissions.canEdit}
      gaps={!workspace.isDemo}
    >
      {children}
    </WorkspaceShell>
  );
}
