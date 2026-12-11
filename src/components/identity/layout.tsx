import Link from "next/link";
import type { ReactNode } from "react";

export function Wordmark() {
  return (
    <Link className="wordmark" href="/">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Clearance
    </Link>
  );
}

export function IdentityLayout({ children }: { children: ReactNode }) {
  return (
    <div className="identity-frame">
      <header className="identity-header">
        <Wordmark />
      </header>
      <main className="identity-main">
        <div className="identity-card">{children}</div>
        <aside className="identity-aside" aria-label="About Clearance">
          <div className="identity-example">
            <p className="identity-example-label">Example policy</p>
            <p className="identity-example-title">Travel and expenses</p>
            <blockquote>
              Keep the itemised receipt and submit it with your expense claim.
            </blockquote>
          </div>
          <p className="identity-tagline">
            A private knowledge desk for your team.
          </p>
        </aside>
      </main>
    </div>
  );
}
