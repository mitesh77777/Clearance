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
import {
  DisplayDate,
  DocumentText,
} from "@/components/documents/document-text";
import { inlineParts } from "@/server/documents/content";

const stages = {
  context: "Resolving the follow-up…",
  retrieval: "Searching your policies…",
  generation: "Writing from the evidence…",
};
const states: Partial<Record<AskResult["kind"], [string, string]>> = {
  partial: [
    "Some details are unresolved",
    "The published policies support the points above.",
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
    "Source access changed during this answer",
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
  interrupted?: "stopped" | "failed";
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
}: {
  workspace: string;
  starters: { label: string; question: string }[];
}) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [stage, setStage] = useState<keyof typeof stages | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [selected, setSelected] = useState<{
    citation: Citation;
    number?: number;
  }>();
  const [detail, setDetail] = useState<SourceDetail | null | undefined>(
    undefined,
  );
  const composer = useRef<HTMLTextAreaElement>(null);
  const active = useRef<AbortController | null>(null);
  const sourceRequest = useRef<AbortController | null>(null);
  const sourceDialog = useRef<HTMLDialogElement>(null);
  const sourceTrigger = useRef<HTMLButtonElement | null>(null);
  const currentTurn = useRef<HTMLElement>(null);
  const endpoint = "/api/ask/" + workspace;
  const library = "/workspaces/" + workspace + "/library";
  const busy = stage !== null;

  useEffect(
    () => () => {
      active.current?.abort();
      sourceRequest.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (turns.length > 1 && stage === "retrieval") {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      currentTurn.current?.scrollIntoView({
        behavior: reduced ? "instant" : "smooth",
        block: "start",
      });
    }
  }, [turns.length, stage]);

  async function send(text: string, retry = false) {
    const query = text.trim();
    if (!query || active.current) return;
    const previous = turns.at(-1);
    const before = retry
      ? previous?.before
      : (previous?.result?.conversation ?? previous?.before);
    const request = new AbortController();
    active.current = request;
    setQuestion("");
    setClaims([]);
    setStage("retrieval");
    setCopyStatus("");
    const requested = retry ? turns.slice(0, -1) : turns;
    const turn = { question: query, before };
    setTurns([...requested, turn]);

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
      if (active.current === request)
        setTurns([
          ...requested,
          {
            ...turn,
            interrupted: request.signal.aborted ? "stopped" : "failed",
          },
        ]);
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
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function cite(
    event: MouseEvent<HTMLButtonElement>,
    citation: Citation,
    number?: number,
  ) {
    sourceTrigger.current = event.currentTarget;
    sourceRequest.current?.abort();
    const request = new AbortController();
    sourceRequest.current = request;
    setSelected({ citation, number });
    setDetail(undefined);
    sourceDialog.current?.showModal();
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
    sourceRequest.current?.abort();
    sourceRequest.current = null;
    setSelected(undefined);
    setDetail(undefined);
    if (sourceTrigger.current?.isConnected)
      sourceTrigger.current.focus({ preventScroll: true });
    sourceTrigger.current = null;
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
      onClick={(event) => void cite(event, citation, number)}
    >
      {number}
    </button>
  );

  function answer(turn: Turn, last: boolean) {
    const content = turn.result?.claims ?? (last && busy ? claims : []);
    const citations = new Map<string, number>();
    for (const item of content)
      for (const source of item.sources)
        if (!citations.has(sourceKey(source)))
          citations.set(sourceKey(source), citations.size + 1);
    const status = turn.result && states[turn.result.kind];
    const unavailable =
      turn.interrupted === "stopped"
        ? "Generation stopped."
        : turn.interrupted === "failed"
          ? "The answer couldn’t be completed. Try again."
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
                      showCitation(source, citations.get(sourceKey(source))!),
                    )}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
        {(status || unavailable) && (
          <div className="ask-status">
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
            {turn.result?.kind === "insufficient" && (
              <Link href={library} prefetch={false}>
                Open Library
              </Link>
            )}
          </div>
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
    <div className={"ask-desk" + (turns.length ? " ask-thread" : "")}>
      <header className="ask-toolbar">
        <span className="ask-brand">
          <i aria-hidden="true" /> Ask
        </span>
        <button type="button" className="ask-new" onClick={reset}>
          <span aria-hidden="true">+</span> New conversation
        </button>
      </header>
      {turns.length === 0 ? (
        <section className="ask-welcome" aria-labelledby="ask-title">
          <div className="ask-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <h1 id="ask-title">What do you need to know?</h1>
          <p>
            Ask about a policy or process. Open any citation to read the exact
            paragraph.
          </p>
        </section>
      ) : (
        <section className="ask-transcript" aria-label="Conversation">
          <h1 className="sr-only">Ask your handbook</h1>
          {turns.map((turn, index) => {
            const last = index === turns.length - 1;
            return (
              <article
                key={index}
                className="ask-turn"
                ref={last ? currentTurn : undefined}
              >
                <h2 className="ask-question">{turn.question}</h2>
                <div className="ask-response">
                  <div className="ask-response-label">
                    <i aria-hidden="true" /> Clearance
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
      <div className="ask-input-region">
        <form className="ask-composer" onSubmit={submit}>
          <label className="sr-only" htmlFor="ask-question">
            {turns.length ? "Ask a follow-up" : "Ask a question"}
          </label>
          <textarea
            id="ask-question"
            ref={composer}
            rows={2}
            value={question}
            maxLength={800}
            placeholder={
              turns.length
                ? "Ask a follow-up…"
                : "Ask a question about your handbook…"
            }
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                if (!busy) event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="ask-composer-footer">
            <span className="ask-shortcut">Ctrl or ⌘ + Enter</span>
            {busy ? (
              <button
                type="button"
                className="ask-send ask-stop"
                onClick={() => active.current?.abort()}
              >
                Stop <span aria-hidden="true">■</span>
              </button>
            ) : (
              <button
                type="submit"
                className="ask-send"
                disabled={!question.trim()}
              >
                Ask <span aria-hidden="true">↑</span>
              </button>
            )}
          </div>
        </form>
        {!turns.length && starters.length > 0 && (
          <section className="ask-starters" aria-label="Suggested questions">
            {starters.map(({ label, question: prompt }) => (
              <button
                type="button"
                key={label}
                onClick={() => {
                  setQuestion(prompt);
                  composer.current?.focus();
                }}
              >
                <strong>{label}</strong>
                <span>{prompt}</span>
                <i aria-hidden="true">↗</i>
              </button>
            ))}
          </section>
        )}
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

      <dialog
        ref={sourceDialog}
        className="ask-source"
        aria-labelledby="ask-source-title"
        onClose={closeSource}
      >
        <header>
          <h2 id="ask-source-title">
            {selected?.number
              ? "Source " + selected.number
              : "Source paragraph"}
          </h2>
          <button type="button" onClick={() => sourceDialog.current?.close()}>
            ← Back<span className="sr-only"> to conversation</span>
          </button>
        </header>
        <div className="ask-source-body" aria-live="polite">
          {detail === undefined ? (
            <p>Checking source access…</p>
          ) : detail === null ? (
            <h3>Source unavailable</h3>
          ) : (
            <>
              <h3>{detail.title}</h3>
              {!!detail.heading.length && (
                <p className="ask-source-heading">
                  {detail.heading.join(" / ")}
                </p>
              )}
              <dl className="publication-metadata">
                <div>
                  <dt>Published</dt>
                  <dd>
                    <DisplayDate value={detail.published} />
                  </dd>
                </div>
                {detail.effective && (
                  <div>
                    <dt>Effective</dt>
                    <dd>
                      <DisplayDate value={detail.effective} />
                    </dd>
                  </div>
                )}
              </dl>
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
    </div>
  );
}
