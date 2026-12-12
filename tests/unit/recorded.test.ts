import { expect, it } from "vitest";
import {
  matchRecordedExample,
  recordedExamplesFor,
} from "../../src/server/ask/recorded-examples";

it("offers only persona-appropriate recorded examples", () => {
  const employee = recordedExamplesFor("employee").map(
    ({ question }) => question,
  );
  expect(employee).toContain(
    "Can I claim a cab after weekend on-call, and what receipt do I need?",
  );
  expect(employee).toContain("Who approves a missing cab receipt exception?");
  const finance = recordedExamplesFor("finance").map(
    ({ question }) => question,
  );
  expect(finance).toContain("Who approves a missing cab receipt exception?");
  const visitor = recordedExamplesFor("visitor").map(
    ({ question }) => question,
  );
  expect(visitor).toContain("Who approves a missing cab receipt exception?");
});

it("matches a persona-specific recorded example over the generic one", () => {
  expect(
    matchRecordedExample(
      "finance",
      "Who approves a missing cab receipt exception?",
    )?.id,
  ).toBe("finance-exception");
  expect(
    matchRecordedExample(
      "employee",
      "Who approves a missing cab receipt exception?",
    )?.id,
  ).toBe("employee-exception");
  expect(
    matchRecordedExample(
      "owner",
      "Who approves a missing cab receipt exception?",
    )?.id,
  ).toBe("employee-exception");
});

it("matches paraphrases and rejects unrelated questions", () => {
  expect(
    matchRecordedExample("employee", "what if I lost the receipt?")?.id,
  ).toBe("lost-receipt");
  expect(
    matchRecordedExample("employee", "Can I claim a cab after weekend on-call?")
      ?.id,
  ).toBe("weekend-cab");
  expect(
    matchRecordedExample("employee", "How do I request a new laptop?"),
  ).toBeUndefined();
});

it("does not answer an unrelated question that merely contains an example phrase", () => {
  expect(
    matchRecordedExample(
      "employee",
      "What is the capital of France? weekend cab",
    ),
  ).toBeUndefined();
  expect(
    matchRecordedExample(
      "employee",
      "Tell me a joke about the weather and also lost receipt",
    ),
  ).toBeUndefined();
});
