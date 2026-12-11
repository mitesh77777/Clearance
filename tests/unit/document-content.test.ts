import { describe, expect, it } from "vitest";
import {
  buildPassages,
  inlineParts,
  parseDocument,
} from "../../src/server/documents/content";

describe("Document parsing", () => {
  it("gives paragraphs stable anchors and respects the heading hierarchy", () => {
    const source =
      "## Travel\r\n\r\nA trip can be reimbursed.\r\n\r\n### Receipts\r\n\r\n- Keep the receipt.\r\n- Attach it to the report.\r\n\r\n## Other\r\n\r\nSubmit by Friday.";
    const blocks = parseDocument(source, "markdown");
    expect(parseDocument(source.replace(/\r\n/g, "\n"), "markdown")).toEqual(
      blocks,
    );
    expect(buildPassages(blocks, "markdown")).toEqual([
      {
        ordinal: 0,
        heading_path: ["Travel"],
        paragraph_ids: ["p-1"],
        body: "A trip can be reimbursed.",
      },
      {
        ordinal: 1,
        heading_path: ["Travel", "Receipts"],
        paragraph_ids: ["p-2", "p-3"],
        body: "Keep the receipt.\n\nAttach it to the report.",
      },
      {
        ordinal: 2,
        heading_path: ["Other"],
        paragraph_ids: ["p-4"],
        body: "Submit by Friday.",
      },
    ]);
  });

  it("keeps plain text literal and extracts only labels from Markdown links and images", () => {
    const source =
      "## Literal heading\n\nExample ![image](https://invalid.test/file) **bold** <script>";
    const text = parseDocument(source, "text");
    expect(text.map(({ kind }) => kind)).toEqual(["paragraph", "paragraph"]);
    expect(buildPassages(text, "text")[0]?.body).toBe(source);
    const markdown = parseDocument(source, "markdown");
    expect(buildPassages(markdown, "markdown")[0]?.body).toBe(
      "Example image bold <script>",
    );
    expect(inlineParts("[link](javascript:alert)")).toEqual([
      { kind: "text", text: "" },
      { kind: "text", text: "link" },
      { kind: "text", text: "" },
    ]);
  });

  it("bounds a long passage without splitting a Unicode character or changing its anchor", () => {
    const source = "x".repeat(1199) + "🚕" + "y".repeat(100);
    const chunks = buildPassages(parseDocument(source, "text"), "text");
    expect(chunks.map(({ body }) => body).join("")).toBe(source);
    expect(
      chunks.every(
        ({ body, paragraph_ids }) =>
          body.length <= 1200 && paragraph_ids[0] === "p-1",
      ),
    ).toBe(true);
  });
});
