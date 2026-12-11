"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  parseDocument,
  sampleHandbook,
  type DocumentFormat,
} from "@/server/documents/content";
import type { Draft, getNewDocument } from "@/server/documents/documents";
import { saveDocumentAction } from "./actions";
import { DocumentText } from "./document-text";

export function DocumentEditor({
  workspace,
  document,
  draft,
  options,
}: {
  workspace: string;
  document: string | null;
  draft?: Draft;
  options: Awaited<ReturnType<typeof getNewDocument>>;
}) {
  const [result, submit, pending] = useActionState(
    saveDocumentAction.bind(null, workspace, document, draft?.revision ?? null),
    null,
  );
  const [title, setTitle] = useState(draft?.title ?? "");
  const [source, setSource] = useState(draft?.source ?? "");
  const [format, setFormat] = useState<DocumentFormat>(
    draft?.format ?? "markdown",
  );
  const [effective, setEffective] = useState(draft?.effectiveOn ?? "");
  const [audience, setAudience] = useState(
    draft ? (draft.everyone ? "everyone" : "teams") : "",
  );
  const [teams, setTeams] = useState(draft?.teams ?? []);
  const [owner, setOwner] = useState(draft?.owner ?? options.actorId);
  const [editors, setEditors] = useState(draft?.editors ?? []);
  const [error, setError] = useState("");
  const [upload, setUpload] = useState("");
  const [preview, setPreview] = useState(false);
  const blocks = preview ? parseDocument(source, format) : [];
  const dirty =
    !!draft &&
    (title !== draft.title ||
      source !== draft.source ||
      format !== draft.format ||
      effective !== (draft.effectiveOn ?? "") ||
      audience !== (draft.everyone ? "everyone" : "teams") ||
      (audience === "teams" && !sameSelection(teams, draft.teams)) ||
      owner !== draft.owner ||
      !sameSelection(editors, draft.editors));

  function sameSelection(a: string[], b: string[]) {
    return a.length === b.length && a.every((id) => b.includes(id));
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    setError("");
    if (!/\.(md|markdown|txt)$/i.test(file.name) || file.size > 65536) {
      setError("Choose a Markdown or text file of 64 KB or less.");
      return;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (!text.trim() || text.includes("\0")) throw new Error("invalid text");
      setSource(text);
      setFormat(/\.txt$/i.test(file.name) ? "text" : "markdown");
      if (!title.trim())
        setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 160));
      setUpload("File loaded into the editor.");
    } catch {
      setError("Choose a nonempty text file encoded as UTF-8.");
    }
  }

  function useSample() {
    setTitle("Travel and expenses");
    setFormat("markdown");
    setSource(sampleHandbook);
  }

  return (
    <form className="document-editor" action={submit}>
      <div className="editor-main">
        {!document && !source && (
          <div className="sample-note">
            <p>
              Paste your own policy, upload a file, or start with an example.
            </p>
            <button className="link-button" type="button" onClick={useSample}>
              Use sample handbook
            </button>
          </div>
        )}
        <label className="editor-label">
          Document title
          <input
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={160}
            required
            placeholder="e.g. Travel and expenses"
          />
        </label>
        <div className="editor-paper">
          <div className="editor-toolbar">
            <label>
              Format
              <select
                name="format"
                value={format}
                onChange={(event) =>
                  setFormat(event.target.value as DocumentFormat)
                }
              >
                <option value="markdown">Markdown</option>
                <option value="text">Plain text</option>
              </select>
            </label>
            <div className="editor-tools">
              <label className="file-trigger">
                Upload file
                <input
                  type="file"
                  accept=".md,.markdown,.txt"
                  onChange={readFile}
                />
              </label>
              <button
                type="button"
                className="secondary-button"
                aria-expanded={preview}
                onClick={() => setPreview(!preview)}
              >
                {preview ? "Close preview" : "Preview"}
              </button>
            </div>
          </div>
          {(error || upload) && (
            <p
              className={error ? "notice error" : "notice"}
              role={error ? "alert" : "status"}
            >
              {error || upload}
            </p>
          )}
          <label className="editor-source-label">
            Document content
            <textarea
              name="source"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              required
              maxLength={65536}
              rows={12}
              placeholder={
                format === "markdown"
                  ? "## Policy overview"
                  : "Write or paste your policy here."
              }
            />
          </label>
          {preview && (
            <section className="editor-preview" aria-label="Document preview">
              <h2>{title.trim() || "Untitled document"}</h2>
              {blocks.length ? (
                <DocumentText blocks={blocks} format={format} />
              ) : (
                <p className="hint">Add content to preview the document.</p>
              )}
            </section>
          )}
        </div>
      </div>
      <aside className="editor-settings" aria-label="Document settings">
        <fieldset className="editor-fieldset">
          <legend>Audience</legend>
          <p className="hint">Choose who can read the publication.</p>
          {(options.everyone || draft?.everyone) && (
            <label className="check">
              <input
                type="radio"
                name="audience"
                value="everyone"
                checked={audience === "everyone"}
                onChange={() => setAudience("everyone")}
                required
              />
              Everyone in this workspace
            </label>
          )}
          {(options.teams.length > 0 || (draft && !draft.everyone)) && (
            <label className="check">
              <input
                type="radio"
                name="audience"
                value="teams"
                checked={audience === "teams"}
                onChange={() => setAudience("teams")}
                required
              />
              Selected teams
            </label>
          )}
          {audience === "teams" && (
            <div className="audience-teams">
              {options.teams.map((team) => (
                <label className="check" key={team.id}>
                  <input
                    type="checkbox"
                    name="team"
                    value={team.id}
                    checked={teams.includes(team.id)}
                    onChange={(event) =>
                      setTeams(
                        event.target.checked
                          ? [...teams, team.id]
                          : teams.filter((id) => id !== team.id),
                      )
                    }
                  />
                  {team.name}
                  {!team.granted && (
                    <small className="hint">Grant removed</small>
                  )}
                </label>
              ))}
            </div>
          )}
          {options.publication && (
            <p className="hint">
              Narrower access applies when you save. Any wider access starts
              with the next published version.
            </p>
          )}
        </fieldset>
        {options.people.length > 0 && (
          <fieldset className="editor-fieldset">
            <legend>Responsibility</legend>
            <label className="editor-label">
              Document owner
              <select
                name="owner"
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
              >
                {options.people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                    {person.id === options.actorId ? " (you)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <input type="hidden" name="editorsEnabled" value="yes" />
            <details
              className="publisher-picker"
              open={editors.length > 0 || undefined}
            >
              <summary>Assigned publishers</summary>
              <p className="hint">
                Assign draft access. Publishing still requires a workspace
                audience grant.
              </p>
              {options.people
                .filter((person) => person.id !== owner)
                .map((person) => (
                  <label className="check" key={person.id}>
                    <input
                      type="checkbox"
                      name="editor"
                      value={person.id}
                      checked={editors.includes(person.id)}
                      onChange={(event) =>
                        setEditors(
                          event.target.checked
                            ? [...editors, person.id]
                            : editors.filter((id) => id !== person.id),
                        )
                      }
                    />
                    {person.name}
                  </label>
                ))}
              {options.people.length === 1 && (
                <p className="hint">
                  Invite colleagues before assigning publishers.
                </p>
              )}
            </details>
          </fieldset>
        )}
        <label className="editor-label">
          Policy effective date <span className="hint">(optional)</span>
          <input
            type="date"
            name="effectiveOn"
            value={effective}
            onChange={(event) => setEffective(event.target.value)}
          />
        </label>
      </aside>
      <div className="editor-save">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save draft"}
        </Button>
        <div className="editor-feedback" aria-live="polite">
          {result?.error ? (
            <p className="notice error">{result.message}</p>
          ) : dirty ? (
            <span className="hint">Unsaved changes</span>
          ) : result ? (
            <span>{result.message}</span>
          ) : null}
        </div>
      </div>
    </form>
  );
}
