import Link from "next/link";
import { headers } from "next/headers";
import { IdentityLayout } from "@/components/identity/layout";
import { SignOut } from "@/components/identity/auth-form";
import { Button } from "@/components/ui/button";
import { workspaceChoices } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page() {
  const { workspaces, canCreate } = await workspacePage(
    workspaceChoices(await headers()),
  );
  return (
    <IdentityLayout>
      <h1>Your workspaces</h1>
      <p className="intro">
        {workspaces.length
          ? "Choose a workspace to continue."
          : canCreate
            ? "Your founder invitation is ready. Create your private workspace to get started."
            : "You haven’t joined a workspace yet. Open the invitation sent to your email to join."}
      </p>
      {workspaces.length > 0 && (
        <ul className="workspace-list">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link href={`/workspaces/${workspace.id}`} prefetch={false}>
                <span>
                  {workspace.name}
                  <small>{workspace.role}</small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canCreate && (
        <Button asChild>
          <Link href="/workspaces/new">Create workspace</Link>
        </Button>
      )}
      <div className="identity-links">
        <SignOut />
      </div>
    </IdentityLayout>
  );
}
