import { sql } from "drizzle-orm";
import {
  type AskResult,
  type Citation,
  type Claim,
  sourceKey,
} from "../../ask-contract";
import { inlineParts, type ContentBlock } from "../documents/content";
import { asActorContext } from "../identity/workspaces";
import { sealConversation } from "./conversation";
import { matchRecordedExample, normalizeQuestion } from "./recorded-examples";

type Publication = {
  document: string;
  version: string;
  title: string;
  blocks: ContentBlock[];
};

type Locator = { title: string; heading: string[]; text: string };

function locate(
  publication: Publication,
  locator: Locator,
): Citation | undefined {
  let headings: { depth: number; text: string }[] = [];
  const wanted = normalizeQuestion(locator.text);
  for (const block of publication.blocks) {
    if (block.kind === "heading") {
      headings = headings.filter((heading) => heading.depth < block.depth);
      headings.push(block);
      continue;
    }
    if (normalizeQuestion(block.text).includes(wanted)) {
      return {
        document: publication.document,
        version: publication.version,
        title: publication.title,
        paragraph: block.id,
        heading: headings.map((heading) =>
          inlineParts(heading.text)
            .map((part) => part.text)
            .join(""),
        ),
      };
    }
  }
  return;
}

// Resolve a recorded example against the current synthetic publication under
// the visitor's readership. If any cited passage is not readable, the example
// is withheld rather than shown with a broken or unauthorized citation.
export async function recordedAnswer(
  workspace: string,
  actor: string,
  question: string,
  persona: string,
  reason: "unavailable" | "budget",
): Promise<AskResult | undefined> {
  const example = matchRecordedExample(persona, question);
  if (!example) return;
  const claims = await asActorContext(workspace, actor, async (tx) => {
    const rows = await tx.execute<Publication>(sql`
      select p.document_id as document, p.version_id as version, p.title, p.blocks
      from clearance.readable_publication p
      where p.workspace_id = ${workspace}::uuid
    `);
    const publications = new Map(rows.map((row) => [row.title, row]));
    const resolved: Claim[] = [];
    for (const claim of example.claims) {
      const sources: Citation[] = [];
      for (const locator of claim.sources) {
        const publication = publications.get(locator.title);
        if (!publication) return;
        const citation = locate(publication, locator);
        if (!citation) return;
        sources.push(citation);
      }
      if (!sources.length) return;
      resolved.push({ kind: claim.kind, text: claim.text, sources });
    }
    return resolved;
  });
  if (!claims?.length) return;
  const sources = [
    ...new Map(
      claims.flatMap((claim) =>
        claim.sources.map((source) => [sourceKey(source), source] as const),
      ),
    ).values(),
  ];
  const conversation = sealConversation(workspace + "/" + actor, [
    {
      question,
      sources: sources.map(({ document, version, paragraph }) => ({
        document,
        version,
        paragraph,
      })),
    },
  ]);
  return {
    kind: reason,
    claims,
    matches: [],
    unresolved: example.unresolved ? [...example.unresolved] : undefined,
    conversation,
    recorded: { reason, label: "Recorded example" },
  };
}
