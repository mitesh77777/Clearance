import type { ReactNode } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { Wordmark } from "@/components/identity/layout";
import { SignOut } from "@/components/identity/auth-form";
import { WorkspaceNavigation } from "@/components/identity/workspace-nav";
import { getWorkspace } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const workspace = await workspacePage(
    getWorkspace(await headers(), workspaceId),
  );
  return (
    <div className="workspace-frame">
      <a className="skip-link" href="#workspace-main">
        Skip to content
      </a>
      <header className="workspace-header">
        <div className="workspace-header-inner">
          <Wordmark />
          <div className="workspace-context">
            <span className="workspace-name">{workspace.name}</span>
            <Link href="/workspaces" prefetch={false}>
              Switch workspace
            </Link>
            <SignOut />
          </div>
        </div>
      </header>
      <div className="workspace-body">
        <WorkspaceNavigation
          href={`/workspaces/${workspaceId}`}
          admin={workspace.role !== "member"}
        />
        <main className="workspace-content" id="workspace-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
