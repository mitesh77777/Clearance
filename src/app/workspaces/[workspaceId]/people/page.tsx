import { headers } from "next/headers";
import { ActionForm } from "@/components/identity/action-form";
import { manageWorkspaceAction } from "@/components/identity/actions";
import { getPeople } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspacePage(getPeople(await headers(), workspaceId));
  const action = (operation: string, target: string | null = null) =>
    manageWorkspaceAction.bind(null, workspaceId, operation, target);
  return (
    <>
      <h1>People</h1>
      <p className="intro">
        Invite colleagues and manage workspace roles and publishing access.
      </p>
      <section className="admin-panel">
        <h2>Invite a colleague</h2>
        <p>
          Invitations expire after 7 days and can be accepted once by the
          invited email address.
        </p>
        <ActionForm
          action={action("invitation.create")}
          label="Send invitation"
          compact
        >
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
        </ActionForm>
      </section>
      <section className="admin-panel">
        <h2 id="invitation-heading" tabIndex={-1}>
          Invitations
        </h2>
        {data.invitations.length ? (
          <ul className="admin-list">
            {data.invitations.map((invite) => {
              const status = invite.consumedAt
                ? "Accepted"
                : invite.revokedAt
                  ? "Revoked"
                  : invite.expired
                    ? "Expired"
                    : "Pending";
              return (
                <li key={invite.id} className="person-row">
                  <div>
                    <strong>{invite.email}</strong>
                    <p className="hint">{status}</p>
                  </div>
                  {status === "Pending" && (
                    <ActionForm
                      action={action("invitation.revoke", invite.id)}
                      label="Revoke invitation"
                      confirmation={`Revoke the invitation for ${invite.email}?`}
                      focusAfter="invitation-heading"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hint">No invitations yet.</p>
        )}
      </section>
      <section className="admin-panel">
        <h2 id="members-heading" tabIndex={-1}>
          Members
        </h2>
        <ul className="admin-list">
          {data.people.map((person) => (
            <li key={person.id} className="member-entry">
              <div className="person-row">
                <div>
                  <strong>{person.name}</strong>
                  <p className="hint">{person.email}</p>
                </div>
                <span className="role-badge">{person.role}</span>
              </div>
              <details>
                <summary>Manage {person.name}’s access</summary>
                <div className="member-controls">
                  {data.role === "owner" && person.role !== "owner" && (
                    <ActionForm
                      action={action("membership.role", person.id)}
                      label="Save role"
                      compact
                    >
                      <label>
                        Workspace role
                        <select name="role" defaultValue={person.role}>
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                      </label>
                    </ActionForm>
                  )}
                  <ActionForm
                    action={action("publisher.update", person.id)}
                    label="Save publishing access"
                  >
                    <fieldset>
                      <legend>Publishing audiences</legend>
                      <p className="hint">
                        Allow publishing to the selected audiences.
                      </p>
                      <label className="check">
                        <input
                          name="everyone"
                          type="checkbox"
                          defaultChecked={person.publishEveryone}
                        />
                        Everyone in the workspace
                      </label>
                      {data.teams.map((team) => (
                        <label className="check" key={team.id}>
                          <input
                            type="checkbox"
                            name="team"
                            value={team.id}
                            defaultChecked={data.publishers.some(
                              (grant) =>
                                grant.teamId === team.id &&
                                grant.userId === person.id,
                            )}
                          />
                          {team.name}
                        </label>
                      ))}
                    </fieldset>
                  </ActionForm>
                  {(person.role === "member" ||
                    (person.role === "admin" && data.role === "owner")) && (
                    <ActionForm
                      action={action("membership.remove", person.id)}
                      label="Remove member"
                      focusAfter="members-heading"
                      confirmation={`Remove ${person.name}’s workspace access and team memberships?`}
                    />
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
