import Link from "next/link";
import { headers } from "next/headers";
import { ActionForm } from "@/components/identity/action-form";
import { manageWorkspaceAction } from "@/components/identity/actions";
import { getPeople } from "@/server/identity/workspaces";
import { workspacePage } from "@/server/identity/workspace-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  const [{ workspaceId }, query] = await Promise.all([params, searchParams]);
  const data = await workspacePage(getPeople(await headers(), workspaceId));
  const membershipAction = manageWorkspaceAction.bind(
    null,
    workspaceId,
    "team.membership",
    null,
  );

  return (
    <>
      <h1>Teams</h1>
      <p className="intro">
        {query.welcome === "1" && !data.teams.length
          ? "Your workspace is ready. Create your first team to organise colleagues."
          : "Organise colleagues into teams that can be selected as publishing audiences."}
      </p>
      <section className="admin-panel">
        <h2>Create a team</h2>
        <ActionForm
          action={manageWorkspaceAction.bind(
            null,
            workspaceId,
            "team.create",
            null,
          )}
          label="Create team"
          compact
        >
          <label>
            Team name
            <input name="name" maxLength={80} required />
          </label>
        </ActionForm>
      </section>
      <section className="admin-panel">
        <h2>Workspace teams</h2>
        {data.teams.length ? (
          <ul className="admin-list">
            {data.teams.map((team) => {
              const people = data.people.filter((person) =>
                data.members.some(
                  (member) =>
                    member.teamId === team.id && member.userId === person.id,
                ),
              );
              const candidates = data.people.filter(
                (person) => !people.some((member) => member.id === person.id),
              );
              return (
                <li key={team.id} className="team-entry">
                  <h3 id={`team-${team.id}`} tabIndex={-1}>
                    {team.name}
                  </h3>
                  {people.length ? (
                    <ul className="plain-list">
                      {people.map((person) => (
                        <li key={person.id} className="person-row">
                          <span>{person.name}</span>
                          <ActionForm
                            action={membershipAction}
                            label={`Remove ${person.name}`}
                            confirmation={`Remove ${person.name} from ${team.name}?`}
                            focusAfter={`team-${team.id}`}
                          >
                            <input
                              type="hidden"
                              name="teamId"
                              value={team.id}
                            />
                            <input
                              type="hidden"
                              name="userId"
                              value={person.id}
                            />
                          </ActionForm>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hint">No team members yet.</p>
                  )}
                  {candidates.length > 0 && (
                    <ActionForm
                      action={membershipAction}
                      label="Add to team"
                      compact
                    >
                      <input type="hidden" name="teamId" value={team.id} />
                      <input type="hidden" name="enabled" value="yes" />
                      <label>
                        Workspace member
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
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hint">No teams have been created yet.</p>
        )}
      </section>
      <Link href={`/workspaces/${workspaceId}/people`}>Invite colleagues</Link>
    </>
  );
}
