import { Fragment } from "react";
import {
  inlineParts,
  type ContentBlock,
  type DocumentFormat,
} from "@/server/documents/content";

function Inline({ text, format }: { text: string; format: DocumentFormat }) {
  if (format === "text") return text;
  return inlineParts(text).map(({ kind, text }, index) => {
    switch (kind) {
      case "strong":
        return <strong key={index}>{text}</strong>;
      case "em":
        return <em key={index}>{text}</em>;
      case "code":
        return <code key={index}>{text}</code>;
      default:
        return <Fragment key={index}>{text}</Fragment>;
    }
  });
}

export function DocumentText({
  blocks,
  format,
  anchor,
  deepLink,
}: {
  blocks: ContentBlock[];
  format: DocumentFormat;
  anchor?: string;
  deepLink?: (id: string) => string;
}) {
  const groups: ContentBlock[][] = [];
  for (const block of blocks) {
    const previous = groups.at(-1);
    if (
      (block.kind === "bullet" || block.kind === "ordered") &&
      previous?.[0]?.kind === block.kind
    ) {
      previous.push(block);
    } else {
      groups.push([block]);
    }
  }

  function paragraph(block: ContentBlock) {
    const selected = block.id === anchor;
    return (
      <div
        id={deepLink ? block.id : undefined}
        tabIndex={selected ? -1 : undefined}
        className={
          selected
            ? "source-paragraph highlighted-paragraph"
            : "source-paragraph"
        }
      >
        {selected && <span className="passage-label">Linked paragraph</span>}
        {block.kind === "code" ? (
          <pre>
            <code>{block.text}</code>
          </pre>
        ) : (
          <div className="source-lines">
            <Inline text={block.text} format={format} />
          </div>
        )}
        {deepLink && (
          <a
            className="paragraph-link"
            href={deepLink(block.id)}
            aria-label={"Link to paragraph " + block.id.slice(2)}
          >
            ¶
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="source-text">
      {groups.map((group) => {
        const block = group[0]!;
        if (block.kind === "heading") {
          const Heading =
            (["h2", "h2", "h3", "h4", "h5", "h6"] as const)[block.depth - 1] ??
            "h2";
          return (
            <Heading key={block.id} id={deepLink ? block.id : undefined}>
              <Inline text={block.text} format={format} />
            </Heading>
          );
        }
        if (block.kind === "bullet" || block.kind === "ordered") {
          const List = block.kind === "bullet" ? "ul" : "ol";
          return (
            <List key={block.id}>
              {group.map((item) => (
                <li key={item.id}>{paragraph(item)}</li>
              ))}
            </List>
          );
        }
        if (block.kind === "quote")
          return <blockquote key={block.id}>{paragraph(block)}</blockquote>;
        return <Fragment key={block.id}>{paragraph(block)}</Fragment>;
      })}
    </div>
  );
}

export function DisplayDate({ value }: { value: string }) {
  return (
    <time dateTime={value.slice(0, 10)}>
      {new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))}
    </time>
  );
}

export function DocumentIcon() {
  return (
    <span className="document-icon" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
