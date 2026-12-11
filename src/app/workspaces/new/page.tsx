import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { IdentityLayout } from "@/components/identity/layout";
import { ActionForm } from "@/components/identity/action-form";
import { createWorkspaceAction } from "@/components/identity/actions";
import { workspaceChoices } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page() {
  const { canCreate } = await workspacePage(workspaceChoices(await headers()));
  if (!canCreate) redirect("/workspaces");
  return (
    <IdentityLayout>
      <h1>Name your workspace</h1>
      <p className="intro">
        Use a name your colleagues will recognise when they sign in.
      </p>
      <ActionForm action={createWorkspaceAction} label="Create workspace">
        <label>
          Workspace name
          <input name="name" maxLength={80} required />
        </label>
      </ActionForm>
      <div className="identity-links">
        <Link href="/workspaces">Back to workspaces</Link>
      </div>
    </IdentityLayout>
  );
}
