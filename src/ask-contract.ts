import { z } from "zod";

const question = z
  .string()
  .trim()
  .min(1)
  .max(800)
  .refine((value) => !value.includes("\0"));
export const askInput = z.object({
  question,
  conversation: z.string().max(28_000).optional(),
});
export const sourceRef = z.object({
  document: z.uuid(),
  version: z.uuid(),
  paragraph: z.string().regex(/^p-\d{1,5}$/),
});
export type SourceRef = z.infer<typeof sourceRef>;
export const sourceKey = (source: SourceRef) =>
  [source.document, source.version, source.paragraph].join("/");

export type Citation = SourceRef & { title: string; heading: string[] };
export type Claim = {
  text: string;
  sources: Citation[];
  kind: "paragraph" | "bullet" | "draft";
};
export type Match = { source: Citation; excerpt: string };

export type AskResult = {
  kind:
    | "answered"
    | "partial"
    | "insufficient"
    | "unavailable"
    | "budget"
    | "changed"
    | "fixture";
  claims: Claim[];
  matches: Match[];
  unresolved?: string[];
  conversation?: string;
  // A labelled recorded answer used only by the public demo when live AI is
  // unavailable or the demo budget is exhausted.
  recorded?: { reason: "unavailable" | "budget"; label: string };
  // Recorded examples the visitor can try for the selected demo persona.
  examples?: { label: string; question: string }[];
};

export type AskEvent =
  | { type: "progress"; stage: "context" | "retrieval" | "generation" }
  | { type: "claim"; claim: Claim }
  | { type: "result"; result: AskResult }
  | { type: "error" };

export type SourceDetail = Citation & {
  text: string;
  format: "text" | "markdown";
  published: string;
  effective: string | null;
};
