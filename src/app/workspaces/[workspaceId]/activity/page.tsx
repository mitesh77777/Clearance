import { headers } from "next/headers";
import { getPeople } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

const operationNames: Record<string, string> = {
  "workspace.created": "Workspace created",
  "team.create": "Team created",
  "team.membership": "Team membership updated",
  "publisher.update": "Publishing access updated",
  "membership.role_changed": "Workspace role updated",
  "membership.remove": "Workspace access removed",
  "invitation.create": "Invitation issued",
  "invitation.accepted": "Invitation accepted",
  "invitation.revoke": "Invitation revoked",
  "invitation.delivery_failed": "Invitation delivery failed",
};

export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { activity } = await workspacePage(
    getPeople(await headers(), workspaceId),
  );
  return (
    <>
      <h1>Activity</h1>
      <p className="intro">
        The 12 most recent administrative changes in this workspace.
      </p>
      <section className="admin-panel" aria-label="Recent activity">
        {activity.length ? (
          <ul className="admin-list">
            {activity.map((event) => (
              <li key={event.id} className="person-row">
                <span>
                  {operationNames[event.operation] ?? "Workspace updated"}
                </span>
                <time className="hint" dateTime={event.createdAt.toISOString()}>
                  {new Intl.DateTimeFormat("en", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  }).format(event.createdAt)}{" "}
                  UTC
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">No administrative activity yet.</p>
        )}
      </section>
    </>
  );
}
