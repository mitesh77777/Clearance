"use client";

import Link from "next/link";
import {
  type FormEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  type AskEvent,
  type AskResult,
  type Citation,
  type Claim,
  type SourceDetail,
  sourceKey,
} from "@/ask-contract";
import type { GapRecipient } from "@/gap-contract";
import {
  DisplayDate,
  DocumentText,
} from "@/components/documents/document-text";
import { GapSubmitDialog } from "@/components/gaps/gap-submit";
import { Icon } from "@/components/ui/icon";
import { inlineParts } from "@/server/documents/content";

const dockedSource = "(min-width: 1240px)";
const followUps = [
  {
    label: "Summarize the policy",
    question: "Can you summarize the policy we just discussed?",
    icon: "layers",
  },
  {
    label: "Find the next steps",
    question: "What next steps does the policy recommend?",
    icon: "chat",
  },
  {
    label: "Draft a request",
    question:
      "Can you draft a short request based on the policy we just discussed?",
    icon: "file",
  },
] as const;

const stages = {
  context: "Resolving the follow-up…",
  retrieval: "Searching your policies…",
  generation: "Writing from the evidence…",
};
const states: Partial<Record<AskResult["kind"], [string, string]>> = {
  partial: [
    "Some details couldn’t be verified",
    "I couldn’t confirm the following from the published policies.",
  ],
  insufficient: [
    "I couldn’t find enough evidence",
    "Try asking about a specific policy or browse the Library.",
  ],
  unavailable: [
    "AI is temporarily unavailable",
    "You can still inspect matching paragraphs from the Library.",
  ],
  budget: [
    "The daily AI limit has been reached",
    "You can still inspect matching paragraphs from the Library.",
  ],
  changed: [
    "The answer couldn’t be completed",
    "Ask again to use the currently available policies.",
  ],
  fixture: [
    "Local test fixture",
    "This response uses the deterministic test adapter.",
  ],
};

type Turn = {
  question: string;
  before?: string;
  result?: AskResult;
  interrupted?: "stopped" | "failed" | "limited" | "expired";
};

function RichText({ text }: { text: string }) {
  return inlineParts(text).map((part, index) => {
    if (part.kind === "strong") return <strong key={index}>{part.text}</strong>;
    if (part.kind === "em") return <em key={index}>{part.text}</em>;
    if (part.kind === "code") return <code key={index}>{part.text}</code>;
    return part.text;
  });
}

export function AskDesk({
  workspace,
  starters,
  canSubmitGap,
  recipients,
  demo = false,
}: {
  workspace: string;
  starters: { label: string; question: string }[];
  canSubmitGap: boolean;
  recipients: GapRecipient[];
  demo?: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [stage, setStage] = useState<keyof typeof stages | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [gapQuestion, setGapQuestion] = useState<string | null>(null);
  const [gapPreferredDocument, setGapPreferredDocument] = useState<
    string | undefined
  >();
  const [selected, setSelected] = useState<{
    key: string;
  }>();
  const [detail, setDetail] = useState<SourceDetail | null | undefined>(
    undefined,
  );
  const composer = useRef<HTMLTextAreaElement>(null);
  const active = useRef<AbortController | null>(null);
  const sourceRequest = useRef<AbortController | null>(null);
  const sourceDialog = useRef<HTMLDialogElement>(null);
  const sourceTrigger = useRef<HTMLButtonElement | null>(null);
  const gapTrigger = useRef<HTMLButtonElement | null>(null);
  const sourceBody = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  const endpoint = "/api/ask/" + workspace;
  const library = "/workspaces/" + workspace + "/library";
  const busy = stage !== null;
  const latest = turns.at(-1)?.result;

  useEffect(
    () => () => {
      active.current?.abort();
      sourceRequest.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const media = window.matchMedia(dockedSource);
    function resize() {
      const dialog = sourceDialog.current;
      if (!dialog?.open) return;
      dialog.close();
      if (media.matches) dialog.show();
      else dialog.showModal();
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    sourceBody.current?.scrollTo({ top: 0 });
  }, [selected, detail]);

  async function send(text: string, retry = false) {
    const query = text.trim();
    if (!query || active.current) return;
    const previous = turns.at(-1);
    const before = retry
      ? previous?.before
      : (previous?.result?.conversation ?? previous?.before);
    const request = new AbortController();
    active.current = request;
    const scroll = reading.current;
    const nearEnd =
      scroll &&
      scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 120;
    setQuestion("");
    setClaims([]);
    setStage("retrieval");
    setCopyStatus("");
    const requested = retry ? turns.slice(0, -1) : turns;
    const turn = { question: query, before };
    setTurns([...requested, turn]);
    if (nearEnd && turns.length > 0)
      window.requestAnimationFrame(() => {
        if (scroll && active.current === request)
          scroll.scrollTop = scroll.scrollHeight;
      });

    function receive(event: AskEvent) {
      if (active.current !== request) return false;
      switch (event.type) {
        case "progress":
          setStage(event.stage);
          break;
        case "claim":
          setClaims((current) => [...current, event.claim]);
          break;
        case "result":
          setTurns([...requested, { ...turn, result: event.result }]);
          return true;
        case "error":
          throw new Error("Answer unavailable");
      }
      return false;
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: query, conversation: before }),
        signal: request.signal,
      });
      if (response.status === 429) {
        setQuestion((draft) => draft || query);
        setTurns([...requested, { ...turn, interrupted: "limited" }]);
        return;
      }
      if (response.status === 403 && demo) {
        setQuestion((draft) => draft || query);
        setTurns([...requested, { ...turn, interrupted: "expired" }]);
        return;
      }
      if (!response.ok || !response.body) throw new Error("Answer unavailable");
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      let complete = false;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          if (complete) continue;
          buffer += part.value;
          let delimiter: number;
          while ((delimiter = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, delimiter);
            buffer = buffer.slice(delimiter + 1);
            if (receive(JSON.parse(line) as AskEvent)) {
              complete = true;
              break;
            }
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      if (!complete) throw new Error("Answer interrupted");
    } catch {
      if (active.current === request) {
        if (!request.signal.aborted) setQuestion((draft) => draft || query);
        setTurns([
          ...requested,
          {
            ...turn,
            interrupted: request.signal.aborted ? "stopped" : "failed",
          },
        ]);
      }
    } finally {
      if (active.current === request) {
        active.current = null;
        setStage(null);
        setClaims([]);
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(question);
  }

  function reset() {
    active.current?.abort();
    active.current = null;
    sourceDialog.current?.close();
    setTurns([]);
    setClaims([]);
    setStage(null);
    setQuestion("");
    setCopyStatus("");
    composer.current?.focus();
    reading.current?.scrollTo({ top: 0, behavior: "instant" });
  }

  async function cite(
    event: MouseEvent<HTMLButtonElement>,
    citation: Citation,
  ) {
    sourceTrigger.current = event.currentTarget;
    sourceRequest.current?.abort();
    const request = new AbortController();
    sourceRequest.current = request;
    setSelected({ key: sourceKey(citation) });
    setDetail(undefined);
    const dialog = sourceDialog.current;
    if (dialog && !dialog.open) {
      if (window.matchMedia(dockedSource).matches) dialog.show();
      else dialog.showModal();
    }
    dialog
      ?.querySelector<HTMLButtonElement>("header button")
      ?.focus({ preventScroll: true });
    const query = new URLSearchParams({
      document: citation.document,
      version: citation.version,
      paragraph: citation.paragraph,
    });
    try {
      const response = await fetch(endpoint + "?" + query, {
        signal: request.signal,
      });
      const result = response.ok
        ? ((await response.json()) as SourceDetail)
        : null;
      if (sourceRequest.current === request) setDetail(result);
    } catch {
      if (sourceRequest.current === request) setDetail(null);
    }
  }

  function closeSource() {
    if (sourceDialog.current?.open) return;
    sourceRequest.current?.abort();
    sourceRequest.current = null;
    setSelected(undefined);
    setDetail(undefined);
    if (sourceTrigger.current?.isConnected)
      sourceTrigger.current.focus({ preventScroll: true });
    sourceTrigger.current = null;
  }

  function openGap(
    event: MouseEvent<HTMLButtonElement>,
    prompt: string,
    result: AskResult,
  ) {
    gapTrigger.current = event.currentTarget;
    setGapQuestion(prompt);
    setGapPreferredDocument(
      result.claims.flatMap((claim) => claim.sources)[0]?.document,
    );
  }

  function closeGap() {
    setGapQuestion(null);
    setGapPreferredDocument(undefined);
    if (gapTrigger.current?.isConnected)
      gapTrigger.current.focus({ preventScroll: true });
    gapTrigger.current = null;
  }

  async function copy(content: Claim[]) {
    const draft = content.filter((claim) => claim.kind === "draft");
    const text = (draft.length ? draft : content)
      .map(
        (claim) =>
          (claim.kind === "bullet" ? "• " : "") +
          inlineParts(claim.text)
            .map((part) => part.text)
            .join(""),
      )
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(draft.length ? "Draft copied" : "Answer copied");
    } catch {
      setCopyStatus("Copy unavailable. Select the text to copy it.");
    }
  }

  const showCitation = (citation: Citation, number: number) => (
    <button
      className="ask-citation"
      key={sourceKey(citation)}
      type="button"
      aria-label={"Source " + number + ": " + citation.title}
      aria-haspopup="dialog"
      aria-pressed={selected?.key === sourceKey(citation)}
      onClick={(event) => void cite(event, citation)}
    >
      {number}
    </button>
  );

  function answer(turn: Turn, last: boolean) {
    const content = turn.result?.claims ?? (last && busy ? claims : []);
    const citations = new Map<string, { source: Citation; number: number }>();
    for (const item of content)
      for (const source of item.sources)
        if (!citations.has(sourceKey(source)))
          citations.set(sourceKey(source), {
            source,
            number: citations.size + 1,
          });
    const status: [string, string] | undefined = turn.result?.recorded
      ? [
          "Recorded example",
          turn.result.recorded.reason === "budget"
            ? "The demo’s live AI budget is exhausted, so this is a recorded example from the sample policies."
            : "Live AI is unavailable, so this is a recorded example from the sample policies.",
        ]
      : turn.result && states[turn.result.kind];
    const unavailable =
      turn.interrupted === "stopped"
        ? "Generation stopped."
        : turn.interrupted === "failed"
          ? "The answer couldn’t be completed. Try again."
          : turn.interrupted === "limited"
            ? "The demo is receiving too many requests. Try again shortly."
            : turn.interrupted === "expired"
              ? "Your demo session expired. Reopen the demo to continue."
              : "";
    return (
      <>
        {content.length > 0 && (
          <div className="ask-prose">
            {content.map((claim, index) => (
              <div key={index} className={"ask-claim ask-claim-" + claim.kind}>
                {claim.kind === "draft" &&
                  content[index - 1]?.kind !== "draft" && (
                    <div className="ask-draft-label">Draft message</div>
                  )}
                <p>
                  <RichText text={claim.text} />
                  <span className="ask-citation-group">
                    {claim.sources.map((source) =>
                      showCitation(
                        source,
                        citations.get(sourceKey(source))!.number,
                      ),
                    )}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
        {(status || unavailable) && (
          <div
            className="ask-status"
            data-kind={turn.result?.recorded ? "recorded" : turn.result?.kind}
          >
            <Icon name="info" />
            <div>
              <h3>{status?.[0] ?? unavailable}</h3>
              {status && <p>{status[1]}</p>}
              {!!turn.result?.unresolved?.length && (
                <ul>
                  {turn.result.unresolved.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
              {!!turn.result?.matches.length && (
                <ul className="ask-matches">
                  {turn.result.matches.map(({ source, excerpt }) => (
                    <li key={sourceKey(source)}>
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={(event) => void cite(event, source)}
                      >
                        <strong>{source.title}</strong>
                        <span>{excerpt}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {!!turn.result?.examples?.length && (
                <div className="ask-recorded-examples">
                  <p>Try a recorded example:</p>
                  <ul>
                    {turn.result.examples.map((example) => (
                      <li key={example.question}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void send(example.question)}
                        >
                          {example.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {turn.interrupted === "expired" && (
                <form action="/demo" method="post">
                  <button type="submit" className="gap-trigger">
                    Reopen the demo <span aria-hidden="true">→</span>
                  </button>
                </form>
              )}
              {canSubmitGap &&
                !busy &&
                (turn.result?.kind === "partial" ||
                  turn.result?.kind === "insufficient") && (
                  <button
                    type="button"
                    className="gap-trigger"
                    onClick={(event) =>
                      openGap(event, turn.question, turn.result!)
                    }
                  >
                    Submit a gap <span aria-hidden="true">→</span>
                  </button>
                )}
              {turn.result?.kind === "insufficient" && (
                <Link href={library} prefetch={false}>
                  Open Library
                </Link>
              )}
            </div>
          </div>
        )}
        {citations.size > 0 && (
          <section className="ask-sources" aria-label="Sources">
            <h3>Sources ({citations.size})</h3>
            <ul>
              {[...citations.values()].map(({ source, number }) => (
                <li key={sourceKey(source)}>
                  <button
                    type="button"
                    className="ask-source-row"
                    aria-haspopup="dialog"
                    aria-pressed={selected?.key === sourceKey(source)}
                    onClick={(event) => void cite(event, source)}
                  >
                    <span className="ask-document-icon">
                      <Icon name="file" />
                    </span>
                    <span className="ask-source-label">
                      <strong>{source.title}</strong>
                      <small>
                        {source.heading.length
                          ? source.heading.join(" / ")
                          : "Paragraph " + source.paragraph.slice(2)}
                      </small>
                    </span>
                    <span
                      className="ask-source-number"
                      aria-label={"Citation " + number}
                    >
                      {number}
                    </span>
                    <Icon name="chevron" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(turn.result || turn.interrupted) && (
          <div className="ask-answer-actions">
            {content.length > 0 && (
              <button type="button" onClick={() => void copy(content)}>
                {content.some((claim) => claim.kind === "draft")
                  ? "Copy draft"
                  : "Copy answer"}
              </button>
            )}
            {last && (
              <button
                type="button"
                onClick={() => void send(turn.question, true)}
              >
                Retry
              </button>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="ask-desk">
      <div className="ask-column">
        <div className="ask-reading" ref={reading}>
          <header className="ask-toolbar">
            <h1>Ask Clearance</h1>
            {turns.length > 0 && (
              <button type="button" className="ask-new" onClick={reset}>
                New conversation
              </button>
            )}
            <p>Get clear, policy-aligned answers with linked sources.</p>
          </header>
          {turns.length === 0 ? (
            <section className="ask-welcome" aria-labelledby="ask-title">
              <span className="ask-mark">
                <Icon name="sparkle" />
              </span>
              <h2 id="ask-title">What do you need to know?</h2>
              <p>
                Ask about a policy or process. Open any citation to read the
                exact paragraph.
              </p>
              {demo && (
                <p className="ask-demo-note">
                  <Icon name="lock" /> Fictional demo. Answers use sample
                  company policies, and switching persona changes what you can
                  read.
                </p>
              )}
              {starters.length > 0 && (
                <div className="ask-starters" aria-label="Suggested questions">
                  {starters.map(({ label, question: prompt }) => (
                    <button
                      type="button"
                      key={label}
                      onClick={() => {
                        setQuestion(prompt);
                        composer.current?.focus();
                      }}
                    >
                      <Icon name="chat" />
                      <span>
                        <strong>{label}</strong>
                        <small>{prompt}</small>
                      </span>
                      <Icon name="arrow" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <section className="ask-transcript" aria-label="Conversation">
              {turns.map((turn, index) => {
                const last = index === turns.length - 1;
                const partial = turn.result?.kind === "partial";
                const supported =
                  !!turn.result?.claims.length ||
                  (last && busy && claims.length > 0);
                return (
                  <article key={index} className="ask-turn">
                    <div className="ask-question-line">
                      <span className="ask-person">
                        <Icon name="person" />
                      </span>
                      <h2 className="ask-question">{turn.question}</h2>
                    </div>
                    <div className="ask-response">
                      <div className="ask-response-meta">
                        <span
                          className="ask-response-label"
                          data-partial={partial}
                          data-recorded={Boolean(turn.result?.recorded)}
                        >
                          <Icon name="sparkle" />{" "}
                          {turn.result?.recorded
                            ? "Recorded example"
                            : partial
                              ? "Partial answer"
                              : supported
                                ? "Answer"
                                : "Ask Clearance"}
                        </span>
                        {supported && (
                          <>
                            <span className="ask-response-tag">
                              <Icon name="lock" /> Permission-aware
                            </span>
                            <span className="ask-response-tag">
                              <Icon name="link" /> Source-linked
                            </span>
                          </>
                        )}
                      </div>
                      {answer(turn, last)}
                      {last && stage && (
                        <p className="ask-progress">
                          <span aria-hidden="true" />
                          {stages[stage]}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
          {!busy && !!latest?.claims.length && (
            <section
              className="ask-followups"
              aria-labelledby="ask-followup-title"
            >
              <h2 id="ask-followup-title">
                <Icon name="sparkle" /> Try a follow-up
              </h2>
              <div>
                {followUps.map(({ label, question: prompt, icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setQuestion(prompt);
                      composer.current?.focus({ preventScroll: true });
                    }}
                  >
                    <Icon name={icon} /> {label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="ask-input-region">
          <form className="ask-composer" onSubmit={submit}>
            <label className="sr-only" htmlFor="ask-question">
              {turns.length ? "Ask a follow-up" : "Ask a question"}
            </label>
            <textarea
              id="ask-question"
              ref={composer}
              rows={1}
              value={question}
              maxLength={800}
              placeholder={
                turns.length
                  ? "Ask another question…"
                  : "Ask about your policies…"
              }
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.nativeEvent.isComposing &&
                  (event.ctrlKey ||
                    event.metaKey ||
                    (!event.shiftKey &&
                      window.matchMedia("(hover: hover) and (pointer: fine)")
                        .matches))
                ) {
                  event.preventDefault();
                  if (!busy) event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {busy ? (
              <button
                type="button"
                className="ask-send ask-stop"
                aria-label="Stop generating"
                onClick={() => active.current?.abort()}
              >
                <Icon name="square" />
              </button>
            ) : (
              <button
                type="submit"
                className="ask-send"
                aria-label="Ask"
                disabled={!question.trim()}
              >
                <Icon name="send" />
              </button>
            )}
          </form>
          {copyStatus && <p className="ask-copy-status">{copyStatus}</p>}
        </div>
        <span className="sr-only" role="status">
          {stage
            ? stages[stage]
            : copyStatus ||
              (turns.at(-1)?.result
                ? "Response ready."
                : turns.at(-1)?.interrupted
                  ? "Response interrupted."
                  : "")}
        </span>
      </div>

      <dialog
        ref={sourceDialog}
        className="ask-source"
        aria-labelledby="ask-source-title"
        onClose={closeSource}
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            window.matchMedia(dockedSource).matches
          ) {
            sourceDialog.current?.close();
          }
        }}
      >
        <header>
          <h2 id="ask-source-title">Source preview</h2>
          <button
            type="button"
            aria-label="Close source preview"
            onClick={() => sourceDialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="ask-source-body" ref={sourceBody} aria-live="polite">
          {detail === undefined ? (
            <p>Checking source access…</p>
          ) : detail === null ? (
            <div className="ask-status">
              <Icon name="info" />
              <p>This source is no longer available.</p>
            </div>
          ) : (
            <>
              <div className="ask-evidence-card">
                <div className="ask-evidence-identity">
                  <span className="ask-document-icon">
                    <Icon name="file" />
                  </span>
                  <div>
                    <h3>{detail.title}</h3>
                    <p>Paragraph {detail.paragraph.slice(2)}</p>
                  </div>
                </div>
                <h4>
                  {detail.heading.length
                    ? detail.heading.join(" / ")
                    : "Supporting passage"}
                </h4>
                <DocumentText
                  format={detail.format}
                  anchor={detail.paragraph}
                  blocks={[
                    {
                      id: detail.paragraph,
                      kind: "paragraph",
                      text: detail.text,
                    },
                  ]}
                />
              </div>
              <dl className="publication-metadata">
                <div>
                  <dt>
                    <Icon name="calendar" /> Published
                  </dt>
                  <dd>
                    <DisplayDate value={detail.published} />
                  </dd>
                </div>
                {detail.effective && (
                  <div>
                    <dt>
                      <Icon name="calendar" /> Effective
                    </dt>
                    <dd>
                      <DisplayDate value={detail.effective} />
                    </dd>
                  </div>
                )}
                <div>
                  <dt>
                    <Icon name="file" /> Version
                  </dt>
                  <dd className="ask-version">{detail.version}</dd>
                </div>
                <div>
                  <dt>
                    <Icon name="lock" /> Access
                  </dt>
                  <dd>
                    <span className="ask-access-tag">Available to you</span>
                  </dd>
                </div>
              </dl>
              <Link
                className="quiet-link"
                prefetch={false}
                href={
                  library +
                  "/" +
                  detail.document +
                  "?v=" +
                  detail.version +
                  "&p=" +
                  detail.paragraph +
                  "#" +
                  detail.paragraph
                }
              >
                Open in Library <span aria-hidden="true">↗</span>
              </Link>
            </>
          )}
        </div>
      </dialog>
      {gapQuestion !== null && (
        <GapSubmitDialog
          workspace={workspace}
          question={gapQuestion}
          preferredDocument={gapPreferredDocument}
          recipients={recipients}
          onClose={closeGap}
        />
      )}
    </div>
  );
}
