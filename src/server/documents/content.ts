export type DocumentFormat = "text" | "markdown";

export type ContentBlock =
  | { kind: "heading"; id: string; depth: number; text: string }
  | {
      kind: "paragraph" | "bullet" | "ordered" | "quote" | "code";
      id: string;
      text: string;
    };

const heading = /^(#{1,6})\s+(.+?)\s*#*$/;
const bullet = /^[-+*]\s+(.+)$/;
const ordered = /^\d{1,4}[.)]\s+(.+)$/;
const quote = /^>\s?(.+)$/;
const fence = /^ {0,3}([~]{3,}|\x60{3,})(.*)$/;
const inline =
  /(!?\[[^\]\n]+\]\([^\n)]*\)|\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/g;

export function inlineParts(source: string) {
  return source.split(inline).map((text, i) => {
    if (i % 2 === 0) return { kind: "text", text };
    if (text.startsWith("[") || text.startsWith("![")) {
      return {
        kind: "text",
        text: text.slice(text.indexOf("[") + 1, text.indexOf("]")),
      };
    }
    if (text.startsWith("\x60"))
      return { kind: "code", text: text.slice(1, -1) };
    const size = text.startsWith("**") || text.startsWith("__") ? 2 : 1;
    return {
      kind: size === 2 ? "strong" : "em",
      text: text.slice(size, -size),
    };
  });
}

export function parseDocument(
  source: string,
  format: DocumentFormat,
): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let paragraph: string[] = [];
  let anchor = 0;
  let code: { marker: string; lines: string[] } | undefined;
  const markdown = format === "markdown";
  const add = (
    kind: Exclude<ContentBlock["kind"], "heading">,
    text: string,
  ) => {
    if (text.trim()) blocks.push({ kind, id: "p-" + ++anchor, text });
  };
  const flush = () => {
    add("paragraph", paragraph.join("\n"));
    paragraph = [];
  };
  for (const line of source.replace(/\r\n?/g, "\n").split("\n")) {
    const trimmed = line.trim();
    if (code) {
      const closing = fence.exec(line);
      if (closing?.[1]?.startsWith(code.marker) && !closing[2]?.trim()) {
        add("code", code.lines.join("\n"));
        code = undefined;
      } else {
        code.lines.push(line);
      }
      continue;
    }
    if (!trimmed) {
      flush();
      continue;
    }
    if (markdown) {
      const opener = fence.exec(line)?.[1];
      const match = heading.exec(trimmed);
      if (opener) {
        flush();
        code = { marker: opener, lines: [] };
        continue;
      }
      if (match?.[1] && match[2]) {
        flush();
        blocks.push({
          kind: "heading",
          id: "h-" + (blocks.length + 1),
          depth: match[1].length,
          text: match[2],
        });
        continue;
      }
      const item = bullet.exec(trimmed)?.[1];
      const number = ordered.exec(trimmed)?.[1];
      const citation = quote.exec(trimmed)?.[1];
      if (item || number || citation) {
        flush();
        if (item) add("bullet", item);
        else if (number) add("ordered", number);
        else if (citation) add("quote", citation);
        continue;
      }
    }
    paragraph.push(markdown ? trimmed : line);
  }
  if (code) add("code", code.lines.join("\n"));
  flush();
  return blocks;
}

const passageLimit = 1200;

export function splitLongText(text: string) {
  const fragments: string[] = [];
  let remaining = text.trim();
  while (remaining.length > passageLimit) {
    const space = remaining.lastIndexOf(" ", passageLimit);
    let end = space >= passageLimit / 2 ? space : passageLimit;
    // Keep astral characters intact when a long token has to be split.
    if (/[\uD800-\uDBFF]$/.test(remaining.slice(0, end))) end--;
    fragments.push(remaining.slice(0, end));
    remaining = remaining.slice(end).trimStart();
  }
  fragments.push(remaining);
  return fragments;
}

export function buildPassages(blocks: ContentBlock[], format: DocumentFormat) {
  const sections: {
    heading_path: string[];
    paragraph_ids: string[];
    body: string;
  }[] = [];
  let path: { depth: number; text: string }[] = [];
  let current: (typeof sections)[number] | undefined;
  const searchable = (text: string) =>
    format === "markdown"
      ? inlineParts(text)
          .map((part) => part.text)
          .join("")
      : text;
  for (const block of blocks) {
    if (block.kind === "heading") {
      path = path.filter((heading) => heading.depth < block.depth);
      path.push({ depth: block.depth, text: searchable(block.text) });
      current = undefined;
      continue;
    }
    const text = block.kind === "code" ? block.text : searchable(block.text);
    for (const fragment of splitLongText(text)) {
      if (
        !current ||
        current.body.length + fragment.length + 2 > passageLimit
      ) {
        current = {
          heading_path: path.map((heading) => heading.text),
          paragraph_ids: [],
          body: "",
        };
        sections.push(current);
      }
      if (!current.paragraph_ids.includes(block.id))
        current.paragraph_ids.push(block.id);
      current.body += (current.body ? "\n\n" : "") + fragment;
    }
  }
  return sections.map((section, ordinal) => ({ ...section, ordinal }));
}

export const sampleHandbook =
  "## Travel after an office event\n\nUse a licensed cab for travel home after an approved evening event.\n\n## Receipts\n\nKeep the itemised receipt and submit it with your expense claim.";
