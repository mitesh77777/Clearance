"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  acceptInvitation,
  createWorkspace,
  manageWorkspace,
  WorkspaceError,
} from "@/server/identity/workspaces";

export type ActionResult = { message: string; error: boolean };

function failure(error: unknown): ActionResult {
  const messages = {
    "signed-out": "Your session ended. Sign in and try again.",
    unavailable: "This workspace or item is unavailable.",
    forbidden: "You don’t have permission to make this change.",
    invalid: "Check the details and try again.",
    duplicate: "That item already exists or has an active invitation.",
    mail: "The invitation could not be delivered. Try again when mail is available.",
    invite:
      "This invitation can’t be used. Check that you signed in with the invited email, or ask for a new link.",
  };
  return {
    error: true,
    message:
      error instanceof WorkspaceError
        ? messages[error.reason]
        : "We couldn’t complete your request. Try again.",
  };
}

export async function createWorkspaceAction(
  _: ActionResult | null,
  form: FormData,
) {
  let id: string;
  try {
    id = await createWorkspace(await headers(), form.get("name"));
  } catch (error) {
    return failure(error);
  }
  redirect(`/workspaces/${id}/teams?welcome=1`);
}

export async function acceptInvitationAction(
  _: ActionResult | null,
  form: FormData,
) {
  let id: string;
  try {
    id = await acceptInvitation(await headers(), form.get("token"));
  } catch (error) {
    return failure(error);
  }
  redirect(`/workspaces/${id}`);
}

export async function manageWorkspaceAction(
  workspaceId: string,
  operation: string,
  target: string | null,
  _: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  try {
    await manageWorkspace(await headers(), workspaceId, {
      operation,
      name: form.get("name"),
      email: form.get("email"),
      id: target,
      userId: target ?? form.get("userId"),
      role: form.get("role"),
      teamId: form.get("teamId"),
      enabled: form.get("enabled") === "yes",
      everyone: form.has("everyone"),
      teams: form.getAll("team"),
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/workspaces/${workspaceId}`, "layout");
  const messages: Record<string, string> = {
    "workspace.rename": "Workspace details saved.",
    "workspace.transfer": "Workspace ownership transferred.",
    "team.create": "Team created.",
    "team.membership": "Team membership updated.",
    "publisher.update": "Publishing access saved.",
    "membership.role": "Workspace role updated.",
    "membership.remove": "Workspace access removed.",
    "invitation.create": "Invitation sent.",
    "invitation.revoke": "Invitation revoked.",
  };
  return { message: messages[operation] ?? "Changes saved.", error: false };
}
