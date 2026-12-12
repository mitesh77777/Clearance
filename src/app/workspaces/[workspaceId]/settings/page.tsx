import Link from "next/link";
import { headers } from "next/headers";
import { ActionForm } from "@/components/identity/action-form";
import { manageWorkspaceAction } from "@/components/identity/actions";
import { operationNames } from "@/components/identity/activity-labels";
import { localDemoEmail } from "@/server/identity/local-demo";
import { getSettings } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspacePage(getSettings(await headers(), workspaceId));
  const action = (operation: string) =>
    manageWorkspaceAction.bind(null, workspaceId, operation, null);
  const owner = data.people.find((person) => person.role === "owner");
  const candidates = data.people.filter(
    (person) => person.role !== "owner" && person.email !== localDemoEmail,
  );
  return (
    <>
      <h1>Settings</h1>
      <p className="intro">
        Manage workspace details, ownership and the shared daily AI allowance.
      </p>
      <section className="admin-panel">
        <h2 id="workspace-details-heading" tabIndex={-1}>
          Workspace details
        </h2>
        <p className="hint">
          This name appears in the workspace switcher and to invited colleagues.
        </p>
        <ActionForm
          action={action("workspace.rename")}
          label="Save workspace name"
          compact
          focusAfter="workspace-details-heading"
        >
          <label>
            Workspace name
            <input
              name="name"
              defaultValue={data.name}
              maxLength={80}
              required
            />
          </label>
        </ActionForm>
      </section>
      <section className="admin-panel">
        <h2 id="ownership-heading" tabIndex={-1}>
          Ownership
        </h2>
        <p>
          {owner ? (
            <>
              The workspace owner is <strong>{owner.name}</strong> (
              {owner.email}).
            </>
          ) : (
            "No workspace owner is recorded."
          )}
        </p>
        {data.role === "owner" && candidates.length > 0 ? (
          <ActionForm
            action={action("workspace.transfer")}
            label="Transfer ownership"
            confirmation={`Transfer ownership to the selected member? You will become an admin and keep administrative access.`}
            focusAfter="ownership-heading"
          >
            <label>
              New owner
              <select name="userId" defaultValue="" required>
                <option value="" disabled>
                  Choose a member
                </option>
                {candidates.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} ({person.email})
                  </option>
                ))}
              </select>
            </label>
          </ActionForm>
        ) : (
          <p className="hint">
            {data.role === "owner"
              ? "Invite another member before transferring ownership."
              : "Only the workspace owner can transfer ownership."}
          </p>
        )}
      </section>
      <section className="admin-panel">
        <h2>Daily AI usage</h2>
        {data.usage ? (
          <>
            <p>
              This workspace has used{" "}
              <strong>{data.usage.workspaceCredits}</strong> of{" "}
              {data.usage.workspaceLimit} credits today.
            </p>
            <p className="hint">
              The shared daily allowance is {data.usage.globalCredits} of{" "}
              {data.usage.globalLimit} credits. Limits reset at 00:00 UTC.
            </p>
          </>
        ) : (
          <p className="hint">Usage is unavailable.</p>
        )}
      </section>
      <section className="admin-panel">
        <h2>Recent administrative changes</h2>
        {data.activity.length ? (
          <ul className="admin-list">
            {data.activity.slice(0, 5).map((event) => (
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
        <Link href={`/workspaces/${workspaceId}/activity`}>
          View all activity
        </Link>
      </section>
    </>
  );
}
