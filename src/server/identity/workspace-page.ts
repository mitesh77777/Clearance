import { notFound, redirect } from "next/navigation";
import { WorkspaceError } from "./workspaces";

export async function workspacePage<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof WorkspaceError) {
      if (error.reason === "signed-out") redirect("/sign-in");
      notFound();
    }
    throw new Error("Workspace data is temporarily unavailable.");
  }
}
