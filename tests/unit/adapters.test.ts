import { expect, it } from "vitest";
import { localEmbedding, localGeneration } from "../../src/server/ask/local-ai";
import { createMailSink } from "../../src/server/identity/local-mail";

it("produces stable, finite embeddings of a fixed dimension", () => {
  const vector = localEmbedding("sample A");
  expect(vector).toHaveLength(32);
  expect(vector.every(Number.isFinite)).toBe(true);
  expect(localEmbedding("sample A")).toEqual(vector);
  expect(localEmbedding("sample B")).not.toEqual(vector);
});

it("produces a repeatable claim referencing the supplied passage", () => {
  const passage = { id: "fixture-1", text: "Sample passage." };
  expect(localGeneration([passage])).toEqual({
    claims: [{ text: passage.text, passageId: passage.id }],
  });
  expect(localGeneration([])).toEqual({ claims: [] });
});

it("can fail each local AI operation independently", () => {
  expect(() => localEmbedding("sample", true)).toThrow(
    "embedding provider unavailable",
  );
  expect(() => localGeneration([], true)).toThrow(
    "generation provider unavailable",
  );
});

it("keeps deliveries in their own inbox until drained", () => {
  const mail = {
    to: "sample@example.test",
    subject: "Fixture",
    text: "Test message.",
  };
  const sink = createMailSink();
  sink.send(mail);
  expect(createMailSink().drain()).toEqual([]);
  expect(sink.drain()).toEqual([mail]);
  expect(sink.drain()).toEqual([]);
});

it("simulates delivery failure without retaining a message", () => {
  const sink = createMailSink(true);
  expect(() =>
    sink.send({ to: "sample@example.test", subject: "Fixture", text: "" }),
  ).toThrow("mail provider unavailable");
  expect(sink.drain()).toEqual([]);
});
