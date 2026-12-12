"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import type { GapSubmitResult } from "@/gap-contract";
import type { ActionResult } from "@/components/identity/actions";
import {
  confirmGapResolution,
  GapError,
  resolveGap,
  returnGap,
  startGapReview,
  submitGap,
  verifyGap,
} from "@/server/gaps/gaps";

function gapFailure(error: unknown): ActionResult {
  const messages: Record<GapError["reason"], string> = {
    "signed-out": "Your session ended. Sign in and try again.",
    unavailable: "This gap is unavailable.",
    forbidden: "You don’t have permission to make this change.",
    invalid: "Check the details and try again.",
    limit:
      "You have too many open gaps. Resolve or wait for a response before submitting another.",
    conflict: "This gap changed. Reload and try again.",
    submitter:
      "The submitter is no longer a member. This gap remains unresolved.",
  };
  return {
    error: true,
    message:
      error instanceof GapError
        ? messages[error.reason]
        : "We couldn’t complete this change. Try again.",
  };
}

export async function submitGapAction(
  workspace: string,
  _: GapSubmitResult | null,
  form: FormData,
): Promise<GapSubmitResult> {
  try {
    const gapId = await submitGap(await headers(), workspace, {
      document: form.get("document"),
      question: form.get("question"),
    });
    return { error: false, message: "Gap submitted.", gapId };
  } catch (error) {
    return { error: true, message: gapFailure(error).message };
  }
}

export async function startGapReviewAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  try {
    await startGapReview(await headers(), workspace, gapId);
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  return { error: false, message: "Review started." };
}

export async function verifyGapAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  let outcome: Awaited<ReturnType<typeof verifyGap>>["outcome"];
  try {
    ({ outcome } = await verifyGap(await headers(), workspace, gapId));
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  const messages: Record<string, string> = {
    answered:
      "Verification completed. Review the result and resolve the gap if it answers the question.",
    partial:
      "Verification completed with an unresolved part. Review the result before resolving.",
    insufficient:
      "Verification found insufficient evidence. The gap remains unresolved.",
    unavailable:
      "AI verification is temporarily unavailable. The gap remains unresolved.",
    budget: "The daily AI limit has been reached. The gap remains unresolved.",
    changed:
      "Access or guidance changed during verification. The gap remains unresolved.",
  };
  return {
    error: false,
    message: messages[outcome] ?? "Verification completed.",
  };
}

export async function resolveGapAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  try {
    await resolveGap(await headers(), workspace, gapId);
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  return { error: false, message: "Gap resolved." };
}

export async function confirmGapResolutionAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  try {
    await confirmGapResolution(await headers(), workspace, gapId);
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  return {
    error: false,
    message: "Resolution confirmed. The gap is resolved.",
  };
}

export async function rejectGapResolutionAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  try {
    await returnGap(await headers(), workspace, gapId, "rejected");
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  return {
    error: false,
    message: "Sent back to the owner as still unresolved.",
  };
}

export async function returnGapAction(
  workspace: string,
  gapId: string,
): Promise<ActionResult> {
  try {
    await returnGap(await headers(), workspace, gapId, "stale");
  } catch (error) {
    return gapFailure(error);
  }
  revalidatePath("/workspaces/" + workspace + "/gaps", "layout");
  return {
    error: false,
    message:
      "Sent back to the owner because the verification is no longer valid.",
  };
}
