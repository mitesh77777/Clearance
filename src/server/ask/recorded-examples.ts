// Hand-reviewed recorded answers for the public demo. They are used only when
// live AI is unavailable or the demo budget is exhausted. Every source locator
// is resolved against the current synthetic publication under the visitor's
// readership before the example is shown, so a recorded example can never
// disclose guidance the selected persona cannot read.

export type DemoPersona = "visitor" | "employee" | "finance" | "owner";

type Locator = { title: string; heading: string[]; text: string };

type RecordedClaim = {
  kind: "paragraph" | "bullet";
  text: string;
  sources: Locator[];
};

export type RecordedExample = {
  id: string;
  label: string;
  personas: readonly (DemoPersona | "any")[];
  question: string;
  aliases: readonly string[];
  claims: readonly RecordedClaim[];
  unresolved?: readonly string[];
};

const travel = (text: string): Locator => ({
  title: "On-call Travel Policy",
  heading: ["Weekend incident response"],
  text,
});
const eligibility = (text: string): Locator => ({
  title: "On-call Travel Policy",
  heading: ["Eligibility"],
  text,
});
const filing = (text: string): Locator => ({
  title: "Expense Claims Handbook",
  heading: ["Filing a claim"],
  text,
});
const lost = (text: string): Locator => ({
  title: "Expense Claims Handbook",
  heading: ["Lost receipts"],
  text,
});
const contractor = (text: string): Locator => ({
  title: "Contractor Travel Guide",
  heading: ["Contractor travel"],
  text,
});
const finance = (text: string): Locator => ({
  title: "Finance Exception Desk Guide",
  heading: ["Missing weekend cab receipts"],
  text,
});

const exceptionQuestion = "Who approves a missing cab receipt exception?";
const exceptionAliases = [
  "who approves a missing cab receipt exception",
  "who approves an exception",
  "missing receipt exception",
  "who approves the exception",
];

export const recordedExamples: readonly RecordedExample[] = [
  {
    id: "weekend-cab",
    label: "Weekend on-call cab",
    personas: ["any"],
    question:
      "Can I claim a cab after weekend on-call, and what receipt do I need?",
    aliases: [
      "can i claim a cab after weekend on-call",
      "weekend on-call cab",
      "cab after weekend on-call",
      "weekend cab",
    ],
    claims: [
      {
        kind: "paragraph",
        text: "Scheduled weekend on-call employees can claim a licensed cab for travel to or from the office when an incident requires an on-site response. The incident ticket must record the dispatch.",
        sources: [
          travel(
            "Employees on the scheduled weekend on-call rotation can claim a licensed cab for travel to or from the office when an incident requires an on-site response.",
          ),
        ],
      },
      {
        kind: "paragraph",
        text: "File the claim under Incident Travel within 10 calendar days. Attach the itemised cab receipt and link the incident ticket.",
        sources: [
          filing(
            "File qualifying on-call cab expenses under Incident Travel in the expense portal within 10 calendar days.",
          ),
        ],
      },
      {
        kind: "paragraph",
        text: "If the receipt is lost, first request a duplicate. If none is available, attach proof of payment and a short note, then ask Finance to review the claim before it is paid.",
        sources: [
          lost("First request a duplicate receipt from the cab provider."),
        ],
      },
    ],
  },
  {
    id: "lost-receipt",
    label: "Missing cab receipt",
    personas: ["any"],
    question: "What should I do if I lost my cab receipt?",
    aliases: [
      "lost my cab receipt",
      "lost receipt",
      "missing receipt",
      "what if i lost the receipt",
    ],
    claims: [
      {
        kind: "paragraph",
        text: "First request a duplicate receipt from the cab provider. If a duplicate is unavailable, attach proof of payment, add a short note explaining why the receipt is missing, and ask Finance to review the claim before it is paid. Proof of payment does not guarantee reimbursement.",
        sources: [
          lost("First request a duplicate receipt from the cab provider."),
        ],
      },
    ],
  },
  {
    id: "employee-exception",
    label: "Missing-receipt exception",
    personas: ["visitor", "employee", "owner"],
    question: exceptionQuestion,
    aliases: exceptionAliases,
    claims: [
      {
        kind: "paragraph",
        text: "The published guidance explains how to file a claim with proof of payment when a receipt is missing, but it does not name who approves a missing-receipt exception.",
        sources: [
          lost("First request a duplicate receipt from the cab provider."),
        ],
      },
    ],
    unresolved: ["Who approves a missing-receipt exception?"],
  },
  {
    id: "finance-exception",
    label: "Finance exception approval",
    personas: ["finance"],
    question: exceptionQuestion,
    aliases: exceptionAliases,
    claims: [
      {
        kind: "paragraph",
        text: "Finance may approve one missing-receipt exception per employee per quarter after matching the proof of payment to the incident ticket and obtaining a Finance lead's sign-off. Record the exception in the internal control ledger as CAB-17.",
        sources: [
          finance(
            "Finance may approve one missing-receipt exception per employee per quarter after matching the proof of payment to the incident ticket and obtaining a Finance lead's sign-off.",
          ),
        ],
      },
    ],
  },
  {
    id: "contractor-travel",
    label: "Contractor travel",
    personas: ["any"],
    question: "How do travel expenses differ for employees and contractors?",
    aliases: [
      "contractor travel",
      "contractor expenses",
      "travel expenses for contractors",
    ],
    claims: [
      {
        kind: "paragraph",
        text: "The employee cab benefit does not cover contractors. For contractors, travel is reimbursable only when the statement of work permits it and the engagement lead approves the trip in writing before travel.",
        sources: [
          eligibility(
            "Routine commuting and remote-only incident response do not qualify. This employee benefit does not cover contractors.",
          ),
          contractor(
            "For contractors, travel is reimbursable only when the statement of work permits it and the engagement lead approves the trip in writing before travel.",
          ),
        ],
      },
    ],
  },
];

export function normalizeQuestion(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function recordedExamplesFor(persona: string) {
  return recordedExamples
    .filter(
      (example) =>
        example.personas.includes("any") ||
        example.personas.includes(persona as DemoPersona),
    )
    .map(({ label, question }) => ({ label, question }));
}

export function matchRecordedExample(persona: string, question: string) {
  const normalized = normalizeQuestion(question);
  if (!normalized) return;
  const scored = recordedExamples.flatMap((example) => {
    if (
      !example.personas.includes("any") &&
      !example.personas.includes(persona as DemoPersona)
    )
      return [];
    const phrases = [example.question, ...example.aliases].map(
      normalizeQuestion,
    );
    const score = phrases.reduce((best, phrase) => {
      if (normalized === phrase) return Math.max(best, 100 + phrase.length);
      // A question may contain the example phrase plus extra words, but the
      // phrase must still be a substantial part of the question. Otherwise an
      // unrelated question that merely mentions "weekend cab" would receive a
      // recorded answer to a different question.
      if (
        normalized.includes(phrase) &&
        phrase.length >= 8 &&
        phrase.length >= normalized.length * 0.5
      )
        return Math.max(best, 50 + phrase.length);
      if (phrase.includes(normalized) && normalized.length >= 8)
        return Math.max(best, 25 + normalized.length);
      return best;
    }, 0);
    if (!score) return [];
    // A persona-specific example outranks a generic one for the same question.
    const personaBonus = example.personas.includes(persona as DemoPersona)
      ? 10
      : 0;
    return [{ example, score: score + personaBonus }];
  });
  scored.sort((left, right) => right.score - left.score);
  return scored[0]?.example;
}
