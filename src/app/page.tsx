import Link from "next/link";
import { BrandMark, Wordmark } from "@/components/brand";
import { MarketingMenu } from "@/components/marketing-menu";
import { Icon } from "@/components/ui/icon";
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
  "After a weekend on-call shift, employees can claim a cab home if they finish at 10 p.m. or later and public transit is unavailable.";

function ProductPreview() {
  return (
    <figure
      className="landing-preview"
      id="fictional-preview"
      tabIndex={-1}
      aria-label="Fictional example of a question, answer and source"
    >
      <figcaption>
        <BrandMark /> Clearance <span>Fictional example</span>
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
                <strong>Eligibility.</strong> You can claim a cab if your shift
                ends at 10 p.m. or later and public transit is unavailable.{" "}
                <b className="preview-number">1</b>
              </p>
              <p>
                <strong>Receipt.</strong> Keep the itemized cab receipt with
                your expense claim. <b className="preview-number">2</b>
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

export default function Home() {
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
          <a href="#fictional-preview">Preview</a>
        </nav>
        <div className="landing-header-actions">
          <Link className="landing-text-button" href="/sign-in">
            Sign in
          </Link>
          <a
            className="landing-button landing-secondary"
            href="#fictional-preview"
          >
            Fictional preview
          </a>
          <Link className="landing-button" href="/workspaces">
            Open workspace
          </Link>
        </div>
        <MarketingMenu />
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
              <Link className="landing-button" href="/workspaces">
                Open Clearance <Icon name="arrow" />
              </Link>
              <a
                className="landing-button landing-secondary"
                href="#fictional-preview"
              >
                See fictional preview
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
          <section className="landing-cta">
            <div>
              <h2>See how an answer links back to your policies.</h2>
              <p>
                Explore the fictional preview. Public demo and evaluation access
                are upcoming.
              </p>
            </div>
            <div className="landing-actions">
              <a className="landing-button" href="#fictional-preview">
                See fictional preview <Icon name="arrow" />
              </a>
              <Link
                className="landing-button landing-secondary"
                href="/sign-in"
              >
                Sign in
              </Link>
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
            <a href="#fictional-preview">Fictional preview</a>
            <Link href="/sign-in">Sign in</Link>
          </div>
        </nav>
      </footer>
    </div>
  );
}
