import { createHash } from "node:crypto";

// Stable synthetic vectors for local plumbing tests. Distances have no semantic meaning.
export function localEmbedding(text: string, unavailable = false): number[] {
  if (unavailable) throw new Error("Local embedding provider unavailable");
  return Array.from(
    createHash("sha256").update(text).digest(),
    (byte) => (byte - 127.5) / 127.5,
  );
}

type Passage = { id: string; text: string };

export function localGeneration(
  passages: readonly Passage[],
  unavailable = false,
) {
  if (unavailable) throw new Error("Local generation provider unavailable");
  const first = passages[0];
  return { claims: first ? [{ text: first.text, passageId: first.id }] : [] };
}
