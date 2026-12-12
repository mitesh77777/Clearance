import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { publicDemoOrigin } from "@/server/identity/local-demo";
import { getWorkspace } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const workspace = await workspacePage(
    getWorkspace(await headers(), workspaceId),
  );
  // The public demo exposes only Ask and Library. The overview's
  // administrative links are not part of the demo.
  if (publicDemoOrigin() && workspace.isDemo)
    redirect("/workspaces/" + workspaceId + "/ask");
  return (
    <>
      <h1>{workspace.name}</h1>
      <p className="intro">
        You’re a{" "}
        {workspace.role === "admin"
          ? "workspace admin"
          : workspace.role === "owner"
            ? "workspace owner"
            : "workspace member"}
        .
      </p>
      <section className="overview-library">
        <div>
          <h2>Library</h2>
          <p className="hint">Find the published policies available to you.</p>
        </div>
        <Link href={"/workspaces/" + workspaceId + "/library"} prefetch={false}>
          Browse Library
        </Link>
      </section>
      <section className="admin-panel">
        <h2>
          {workspace.role === "member" ? "Your teams" : "Workspace teams"}
        </h2>
        {workspace.teams.length ? (
          <ul className="plain-list">
            {workspace.teams.map((team) => (
              <li key={team.id}>{team.name}</li>
            ))}
          </ul>
        ) : (
          <p className="hint">
            {workspace.role === "member"
              ? "You haven’t been added to a team yet."
              : "No teams have been created yet."}
          </p>
        )}
        {workspace.role !== "member" && (
          <Link href={`/workspaces/${workspaceId}/teams`}>Manage teams</Link>
        )}
      </section>
      {workspace.role !== "member" && (
        <section className="admin-panel">
          <h2>Bring in your colleagues</h2>
          <p>Invite people to this workspace and manage their access.</p>
          <Link href={`/workspaces/${workspaceId}/people`}>Manage people</Link>
        </section>
      )}
    </>
  );
}
