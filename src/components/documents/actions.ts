"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  DocumentError,
  getDocumentEditor,
  saveDocument,
  updatePublication,
} from "@/server/documents/documents";
import { wakeIndexWorker } from "@/server/documents/worker";
import { WorkspaceError } from "@/server/identity/workspaces";
import type { ActionResult } from "@/components/identity/actions";

function feedback(error: unknown): ActionResult {
  let message = "We couldn’t complete this change. Try again.";
  if (error instanceof DocumentError) {
    message = {
      denied: "You don’t have publishing or editing access for this change.",
      invalid:
        "Check the title, content and audience. Text must fit within 64 KB and contain at least one paragraph.",
      conflict:
        "This draft changed. Reload the editor and review the latest version before trying again.",
    }[error.reason];
  } else if (error instanceof WorkspaceError && error.reason === "signed-out") {
    message = "Your session ended. Sign in and try again.";
  }
  return { error: true, message };
}

export async function saveDocumentAction(
  workspace: string,
  document: string | null,
  revision: number | null,
  _: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  let id: string;
  try {
    id = await saveDocument(await headers(), workspace, document, revision, {
      title: form.get("title"),
      source: form.get("source"),
      format: form.get("format"),
      effectiveOn: form.get("effectiveOn") || null,
      audience: form.get("audience"),
      teams: form.getAll("team"),
      owner: form.get("owner"),
      editors: form.has("editorsEnabled") ? form.getAll("editor") : null,
    });
  } catch (error) {
    return feedback(error);
  }
  revalidatePath("/workspaces/" + workspace, "layout");
  if (form.has("owner")) {
    try {
      await getDocumentEditor(await headers(), workspace, id);
    } catch (error) {
      if (error instanceof WorkspaceError && error.reason === "unavailable") {
        redirect("/workspaces/" + workspace + "/documents");
      }
      return feedback(error);
    }
  }
  if (!document)
    redirect("/workspaces/" + workspace + "/documents/" + id + "/edit");
  return { error: false, message: "Draft saved." };
}

export async function publicationAction(
  workspace: string,
  document: string,
  revision: number,
  operation: string,
): Promise<ActionResult> {
  try {
    await updatePublication(
      await headers(),
      workspace,
      document,
      revision,
      operation,
    );
  } catch (error) {
    return feedback(error);
  }
  if (operation !== "withdraw") wakeIndexWorker();
  revalidatePath("/workspaces/" + workspace, "layout");
  return {
    error: false,
    message:
      operation === "withdraw"
        ? "Publication withdrawn."
        : "Sent to the indexing queue.",
  };
}
