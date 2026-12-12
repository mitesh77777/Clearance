import Link from "next/link";
import { headers } from "next/headers";
import { BrandMark, Wordmark } from "@/components/brand";
import { DemoEntry } from "@/components/identity/demo-entry";
import { MarketingMenu } from "@/components/marketing-menu";
import { Icon } from "@/components/ui/icon";
import {
  localDemoOrigin,
  publicDemoOrigin,
} from "@/server/identity/local-demo";
import "./landing.css";

const features = [
  {
    icon: "lock",
    title: "Permission-aware answers",
    text: "People get answers drawn from the policies they can already read.",
  },
  {
    icon: "link",
    title: "Source-linked verification",
    text: "Open a citation to inspect the exact paragraph behind a claim.",
  },
  {
    icon: "sparkle",
    title: "Knowledge gap workflow",
    text: "Planned. Report unanswered questions so document owners can improve guidance.",
  },
  {
    icon: "book",
    title: "Private publishing",
    text: "Draft, preview and publish guidance for everyone or a selected team.",
  },
] as const;

const steps = [
  {
    icon: "file",
    title: "Publish documents",
    text: "Add policies and procedures to your private workspace.",
  },
  {
    icon: "search",
    title: "Ask questions",
    text: "Get clear, policy-aligned answers with citations.",
  },
  {
    icon: "checklist",
    title: "Improve guidance",
    text: "Inspect the original guidance, then revise and republish policies as needed.",
  },
] as const;

const policy =
  "Employees on the scheduled weekend on-call rotation can claim a licensed cab for travel to or from the office when an incident requires an on-site response.";

function ProductPreview() {
  return (
    <figure
      className="landing-preview"
      id="sample-policies"
      tabIndex={-1}
      aria-label="Illustration using sample company policies"
    >
      <figcaption>
        <BrandMark /> Clearance <span>Sample workspace preview</span>
      </figcaption>
      <div className="preview-body">
        <div className="preview-nav" aria-hidden="true">
          <span>
            <Icon name="chat" /> Ask
          </span>
          <span>
            <Icon name="layers" /> Library
          </span>
          <span>
            <Icon name="file" /> Documents
          </span>
        </div>
        <div className="preview-conversation">
          <strong>Ask Clearance</strong>
          <p className="preview-question">
            <Icon name="person" /> Can I claim a cab after weekend on-call, and
            what receipt do I need?
          </p>
          <div className="preview-answer">
            <Icon name="sparkle" />
            <div>
              <p>
                <strong>Eligibility.</strong> Scheduled on-call employees can
                claim a cab for an incident that requires an on-site response.{" "}
                <b className="preview-number">1</b>
              </p>
              <p>
                <strong>Receipt.</strong> Attach the itemized cab receipt and
                link the incident ticket. <b className="preview-number">2</b>
              </p>
            </div>
          </div>
          <p className="preview-sources-title">Sources (2)</p>
          <div className="preview-citation">
            <Icon name="file" />{" "}
            <span>
              <strong>On-call Travel Policy</strong>
              <small>Weekend travel</small>
            </span>
            <span className="preview-number">1</span>
          </div>
          <div className="preview-citation">
            <Icon name="file" />{" "}
            <span>
              <strong>Expense Claims Handbook</strong>
              <small>Receipts and claims</small>
            </span>
            <span className="preview-number">2</span>
          </div>
        </div>
        <div className="preview-source">
          <strong>Source preview</strong>
          <div>
            <p>
              <Icon name="file" /> On-call Travel Policy
            </p>
            <h3>Weekend travel</h3>
            <p>
              <mark>{policy}</mark>
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}

const demoMessages: Record<string, string> = {
  "active-session":
    "Sign out of your current workspace before opening the sample workspace.",
  limited:
    "The demo has received too many sign-in attempts. Try again shortly.",
  unavailable:
    "The local sample workspace isn’t ready. Finish setup and wait for the sample policies to publish.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string | string[] }>;
}) {
  const [request, query] = await Promise.all([headers(), searchParams]);
  const publicDemo = publicDemoOrigin();
  const demo = localDemoOrigin() ?? publicDemo;
  const demoEnabled = request.get("host") === demo?.host;
  const demoLabel = publicDemo ? "Try the demo" : "Try Clearance";
  const demoMessage =
    typeof query.demo === "string" && Object.hasOwn(demoMessages, query.demo)
      ? demoMessages[query.demo]
      : undefined;
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-main">
        Skip to content
      </a>
      <header className="landing-header landing-container">
        <Wordmark />
        <nav aria-label="Product">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#demo">{demoEnabled ? "Interactive demo" : "Demo"}</a>
        </nav>
        <div className="landing-header-actions">
          {!publicDemo && (
            <Link className="landing-text-button" href="/sign-in">
              Sign in
            </Link>
          )}
          <a
            className="landing-button landing-secondary"
            href="#sample-policies"
          >
            Sample policies
          </a>
          {demoEnabled ? (
            <DemoEntry label={demoLabel} />
          ) : (
            <Link className="landing-button" href="/workspaces">
              Open workspace
            </Link>
          )}
        </div>
        <MarketingMenu demo={Boolean(publicDemo)} />
      </header>
      <main id="landing-main" tabIndex={-1}>
        <section className="landing-hero landing-container">
          <div className="hero-copy">
            <h1>
              Answers to company policy, grounded in <em>your docs.</em>
            </h1>
            <p>
              Clearance is a permission-aware AI knowledge desk for company
              policies and procedures, with claim-level citations and private
              workspaces.
            </p>
            <div className="landing-actions">
              {demoEnabled ? (
                <DemoEntry label={demoLabel} />
              ) : (
                <Link className="landing-button" href="/workspaces">
                  Open Clearance <Icon name="arrow" />
                </Link>
              )}
              <a
                className="landing-button landing-secondary"
                href="#sample-policies"
              >
                Sample company policies
              </a>
            </div>
          </div>
          <ul className="landing-trust">
            <li>
              <Icon name="lock" /> Private workspace
            </li>
            <li>
              <Icon name="layers" /> Claim-level citations
            </li>
            <li>
              <Icon name="shield" /> Permission-aware
            </li>
            <li>
              <Icon name="people" /> Invite-only access
            </li>
          </ul>
          <ProductPreview />
        </section>
        <section className="landing-section landing-container" id="product">
          <h2>
            A knowledge desk for <em>your policies and procedures.</em>
          </h2>
          <p className="landing-section-intro">
            Turn your company docs into verifiable answers for the right people.
          </p>
          <div className="feature-grid">
            {features.map(({ icon, title, text }) => (
              <article key={title} className="feature-card">
                <div className="feature-icon">
                  <Icon name={icon} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="landing-section landing-workflow" id="how-it-works">
          <div className="landing-container">
            <p className="workflow-eyebrow">How it works</p>
            <h2>From your docs to trusted answers, in three steps.</h2>
            <ol className="workflow-grid">
              {steps.map(({ icon, title, text }, index) => (
                <li key={title}>
                  <div className="workflow-illustration" aria-hidden="true">
                    <div className="workflow-icon">
                      <Icon name={icon} />
                      {index === 1 && <span>Can I work remotely?</span>}
                    </div>
                    {index < steps.length - 1 && (
                      <Icon className="workflow-arrow" name="arrow" />
                    )}
                  </div>
                  <div className="workflow-copy">
                    <span className="workflow-number" aria-hidden="true">
                      {index + 1}
                    </span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <div className="landing-container">
          <section className="landing-cta" id="demo">
            <div>
              <h2>
                {demoEnabled
                  ? "Try the interactive demo."
                  : "See how an answer links back to your policies."}
              </h2>
              <p>
                {demoEnabled
                  ? publicDemo
                    ? "Ask a question about sample company policies, inspect a citation and ask a follow-up. This is a fictional demo."
                    : "Ask a question about sample company policies, inspect a citation and ask a follow-up. This demo runs locally."
                  : "Public interactive demo unavailable. You can still see how citations work in the sample workspace preview."}
              </p>
              {demoEnabled && demoMessage && (
                <p className="notice" role="alert">
                  {demoMessage}
                </p>
              )}
            </div>
            <div className="landing-actions">
              {demoEnabled ? (
                <DemoEntry label={demoLabel} />
              ) : (
                <a className="landing-button" href="#sample-policies">
                  Sample company policies <Icon name="arrow" />
                </a>
              )}
              {!publicDemo && (
                <Link
                  className="landing-button landing-secondary"
                  href="/sign-in"
                >
                  Sign in
                </Link>
              )}
            </div>
          </section>
        </div>
      </main>
      <footer className="landing-footer landing-container">
        <div className="landing-footer-brand">
          <Wordmark />
          <p>
            A permission-aware AI knowledge desk for company policies and
            procedures.
          </p>
        </div>
        <nav aria-label="Footer">
          <div>
            <strong>Product</strong>
            <a href="#product">Overview</a>
            <a href="#how-it-works">How it works</a>
          </div>
          <div>
            <strong>Resources</strong>
            <a href="#sample-policies">Sample company policies</a>
            <a href="#demo">Demo</a>
            {!publicDemo && <Link href="/sign-in">Sign in</Link>}
          </div>
        </nav>
      </footer>
    </div>
  );
}
