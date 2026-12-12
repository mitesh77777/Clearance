import { z } from "zod";
import type { Claim } from "./ask-contract";

export const gapInput = z.object({
  document: z.uuid(),
  question: z
    .string()
    .trim()
    .min(1)
    .max(800)
    .refine((value) => !value.includes("\0")),
});
export type GapInput = z.infer<typeof gapInput>;

export type GapRecipient = {
  document: string;
  title: string;
  owner: string;
  ownerName: string;
};

export type GapStatus =
  "submitted" | "in_review" | "awaiting_submitter" | "resolved";

export type GapOutcome =
  | "answered"
  | "partial"
  | "insufficient"
  | "unavailable"
  | "budget"
  | "changed";

export type GapFailure = Exclude<GapOutcome, "answered" | "partial">;
export type GapDecision = "confirmed" | "rejected" | "stale";

// Only validated claims and their citations are retained. Conversation tokens,
// raw provider traffic and degraded-search excerpts are deliberately excluded.
export type GapVerificationResult = {
  kind: GapOutcome;
  claims: Claim[];
  unresolved: string[];
};

export type GapSubmitResult = {
  error: boolean;
  message: string;
  gapId?: string;
};
