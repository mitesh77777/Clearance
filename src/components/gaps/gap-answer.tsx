import Link from "next/link";
import { sourceKey, type Claim } from "@/ask-contract";
import type { GapOutcome } from "@/gap-contract";
import { Icon } from "@/components/ui/icon";
import { inlineParts } from "@/server/documents/content";

function RichText({ text }: { text: string }) {
  return inlineParts(text).map((part, index) => {
    if (part.kind === "strong") return <strong key={index}>{part.text}</strong>;
    if (part.kind === "em") return <em key={index}>{part.text}</em>;
    if (part.kind === "code") return <code key={index}>{part.text}</code>;
    return part.text;
  });
}

const labels: Record<GapOutcome, string> = {
  answered: "Verified answer",
  partial: "Partial answer",
  insufficient: "Insufficient evidence",
  unavailable: "AI temporarily unavailable",
  budget: "Daily AI limit reached",
  changed: "Access or guidance changed",
};

export function GapAnswer({
  workspace,
  outcome,
  claims,
  unresolved,
  verifiedAt,
  submitterName,
  stale,
}: {
  workspace: string;
  outcome: GapOutcome;
  claims: Claim[];
  unresolved: string[];
  verifiedAt: string;
  submitterName: string;
  stale: boolean;
}) {
  const citations = new Map<
    string,
    { source: Claim["sources"][number]; number: number }
  >();
  for (const claim of claims)
    for (const source of claim.sources)
      if (!citations.has(sourceKey(source)))
        citations.set(sourceKey(source), {
          source,
          number: citations.size + 1,
        });
  const library = "/workspaces/" + workspace + "/library";
  const sourceLink = (source: Claim["sources"][number]) =>
    library +
    "/" +
    source.document +
    "?v=" +
    source.version +
    "&p=" +
    source.paragraph +
    "#" +
    source.paragraph;
  return (
    <div className="gap-answer">
      <div className="gap-answer-meta">
        <span className="gap-answer-label" data-outcome={outcome}>
          <Icon name="sparkle" /> {labels[outcome]}
        </span>
        <span className="gap-answer-context">
          Verified under {submitterName}’s current access
        </span>
      </div>
      {stale ? (
        <div className="gap-notice" data-tone="warning">
          <Icon name="info" />
          <p>
            This verification is no longer valid because access or guidance
            changed.
          </p>
        </div>
      ) : (
        <>
          {claims.length > 0 && (
            <div className="gap-claims">
              {claims.map((claim, index) => (
                <div
                  key={index}
                  className={"gap-claim gap-claim-" + claim.kind}
                >
                  {claim.kind === "draft" &&
                    claims[index - 1]?.kind !== "draft" && (
                      <div className="gap-draft-label">Draft message</div>
                    )}
                  <p>
                    <RichText text={claim.text} />
                    <span className="gap-citation-group">
                      {claim.sources.map((source) => {
                        const number = citations.get(sourceKey(source))!.number;
                        return (
                          <Link
                            key={sourceKey(source)}
                            className="gap-citation"
                            href={sourceLink(source)}
                            prefetch={false}
                            aria-label={
                              "Open source " + number + ", " + source.title
                            }
                          >
                            {number}
                          </Link>
                        );
                      })}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
          {unresolved.length > 0 && (
            <div className="gap-unresolved">
              <Icon name="info" />
              <div>
                <h3>Unresolved part</h3>
                <ul>
                  {unresolved.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {citations.size > 0 && (
            <section className="gap-sources" aria-label="Verification sources">
              <h3>Sources ({citations.size})</h3>
              <ul>
                {[...citations.values()].map(({ source, number }) => (
                  <li key={sourceKey(source)}>
                    <Link
                      className="gap-source-row"
                      href={sourceLink(source)}
                      prefetch={false}
                    >
                      <span className="gap-document-icon">
                        <Icon name="file" />
                      </span>
                      <span className="gap-source-label">
                        <strong>{source.title}</strong>
                        <small>
                          {source.heading.length
                            ? source.heading.join(" / ")
                            : "Paragraph " + source.paragraph.slice(2)}
                        </small>
                      </span>
                      <span
                        className="gap-source-number"
                        aria-label={"Citation " + number}
                      >
                        {number}
                      </span>
                      <Icon name="chevron" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <p className="gap-verified-at">
        Verified{" "}
        <time dateTime={verifiedAt.slice(0, 10)}>
          {new Intl.DateTimeFormat("en", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(verifiedAt))}
        </time>
      </p>
    </div>
  );
}
